import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TransactionStatus } from '../generated/prisma/client.js';
import { availableCents, fromCents } from '../entities/ledger.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Transaction } from '../users/entities/user.entity.js';

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  deposit(accountId: number, amount: number): Promise<Transaction> {
    const cents = parseAmountCents(amount);

    return this.prisma.$transaction(async (db) => {
      await this.lockAccounts(db, [accountId]);
      await this.getAccount(db, accountId);

      return this.createTransaction(db, {
        accountFromId: null,
        accountToId: accountId,
        cents,
      });
    });
  }

  withdraw(accountId: number, amount: number): Promise<Transaction> {
    const cents = parseAmountCents(amount);

    return this.prisma.$transaction(async (db) => {
      await this.lockAccounts(db, [accountId]);
      const account = await this.getAccount(db, accountId);
      this.assertAvailable(account, cents);

      return this.createTransaction(db, {
        accountFromId: accountId,
        accountToId: null,
        cents,
      });
    });
  }

  transfer(
    fromAccountId: number,
    toAccountId: number,
    amount: number,
  ): Promise<Transaction> {
    const cents = parseAmountCents(amount);

    if (fromAccountId === toAccountId) {
      throw new BadRequestException('Cannot transfer to the same account');
    }

    return this.prisma.$transaction(async (db) => {
      await this.lockAccounts(db, [fromAccountId, toAccountId]);
      const fromAccount = await this.getAccount(db, fromAccountId);
      const toAccount = await this.getAccount(db, toAccountId);

      if (fromAccount.currency.trim() !== toAccount.currency.trim()) {
        throw new BadRequestException('Accounts must have the same currency');
      }

      this.assertAvailable(fromAccount, cents);

      return this.createTransaction(db, {
        accountFromId: fromAccountId,
        accountToId: toAccountId,
        cents,
      });
    });
  }

  private async lockAccounts(
    db: Prisma.TransactionClient,
    accountIds: number[],
  ): Promise<void> {
    const ids = [...new Set(accountIds)].sort((left, right) => left - right);

    for (const id of ids) {
      const rows = await db.$queryRaw<Array<{ id: number }>>`
        SELECT id FROM accounts WHERE id = ${id} FOR UPDATE
      `;

      if (rows.length === 0) {
        throw new NotFoundException(`Account ${id} not found`);
      }
    }
  }

  private async getAccount(db: Prisma.TransactionClient, accountId: number) {
    const account = await db.account.findUnique({
      where: { id: accountId },
      include: {
        incoming: true,
        outgoing: { include: { children: true } },
      },
    });

    if (!account) {
      throw new NotFoundException(`Account ${accountId} not found`);
    }

    return account;
  }

  private assertAvailable(
    account: {
      incoming: Parameters<typeof availableCents>[0];
      outgoing: Parameters<typeof availableCents>[1];
    },
    cents: number,
  ): void {
    if (availableCents(account.incoming, account.outgoing) < cents) {
      throw new BadRequestException('Insufficient available funds');
    }
  }

  private async createTransaction(
    db: Prisma.TransactionClient,
    input: {
      accountFromId: number | null;
      accountToId: number | null;
      cents: number;
    },
  ): Promise<Transaction> {
    const created = await db.transaction.create({
      data: {
        accountFromId: input.accountFromId,
        accountToId: input.accountToId,
        amount: fromCents(input.cents).toFixed(2),
        status: TransactionStatus.COMPLETED,
        createdAt: new Date(),
      },
    });

    return {
      id: created.id,
      amount: fromCents(input.cents),
      createdAt: created.createdAt,
    };
  }
}

function parseAmountCents(amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new BadRequestException('Amount must be greater than 0');
  }

  const cents = Math.round(amount * 100);
  if (Math.abs(amount * 100 - cents) > 1e-6) {
    throw new BadRequestException('Amount must have at most 2 decimal places');
  }

  return cents;
}
