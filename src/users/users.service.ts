import { Injectable } from '@nestjs/common';
import {
  availableCents,
  balanceCents,
  fromCents,
  LedgerTx,
  OutgoingTx,
  toCents,
} from '../entities/ledger.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TransactionStatus } from '../generated/prisma/client.js';
import {
  Account,
  MonthlyStats,
  Transaction,
  User,
} from './entities/user.entity.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getUser(name: string): Promise<User | null> {
    const user = await this.prisma.user.findFirst({
      where: { name },
      include: {
        accounts: {
          orderBy: { id: 'asc' },
          include: {
            incoming: true,
            outgoing: { include: { children: true } },
          },
        },
      },
    });

    if (!user) {
      return null;
    }

    const ownAccountIds = new Set(user.accounts.map((account) => account.id));

    return {
      name: user.name,
      accounts: user.accounts.map((account) => this.toAccount(account)),
      monthlyStats: this.toMonthlyStats(user.accounts, ownAccountIds),
    };
  }

  private toAccount(account: {
    id: number;
    currency: string;
    incoming: LedgerTx[];
    outgoing: OutgoingTx[];
  }): Account {
    return {
      id: account.id,
      currency: account.currency.trim(),
      balance: fromCents(balanceCents(account.incoming, account.outgoing)),
      available: fromCents(availableCents(account.incoming, account.outgoing)),
      transactions: this.toTransactions(account.incoming, account.outgoing),
    };
  }

  private toTransactions(
    incoming: LedgerTx[],
    outgoing: LedgerTx[],
  ): Transaction[] {
    const byId = new Map<number, LedgerTx>();

    for (const tx of incoming) {
      byId.set(tx.id, tx);
    }
    for (const tx of outgoing) {
      byId.set(tx.id, tx);
    }

    return [...byId.values()]
      .sort((left, right) => {
        const byDate = left.createdAt.getTime() - right.createdAt.getTime();
        return byDate !== 0 ? byDate : left.id - right.id;
      })
      .map((tx) => ({
        id: tx.id,
        amount: fromCents(toCents(tx.amount)),
        createdAt: tx.createdAt,
      }));
  }

  private toMonthlyStats(
    accounts: Array<{
      id: number;
      currency: string;
      incoming: LedgerTx[];
      outgoing: LedgerTx[];
    }>,
    ownAccountIds: Set<number>,
  ): MonthlyStats[] {
    const buckets = new Map<
      string,
      {
        month: string;
        currency: string;
        incomeCents: number;
        expenseCents: number;
        count: number;
      }
    >();
    const seen = new Set<number>();

    for (const account of accounts) {
      const currency = account.currency.trim();

      for (const tx of [...account.incoming, ...account.outgoing]) {
        if (tx.status !== TransactionStatus.COMPLETED || seen.has(tx.id)) {
          continue;
        }
        seen.add(tx.id);

        const fromOwn =
          tx.accountFromId !== null && ownAccountIds.has(tx.accountFromId);
        const toOwn =
          tx.accountToId !== null && ownAccountIds.has(tx.accountToId);
        if (fromOwn && toOwn) {
          continue;
        }

        const month = utcMonth(tx.createdAt);
        const key = `${month}:${currency}`;
        const bucket = buckets.get(key) ?? {
          month,
          currency,
          incomeCents: 0,
          expenseCents: 0,
          count: 0,
        };

        const amount = toCents(tx.amount);
        if (tx.accountToId === account.id) {
          if (tx.parentId !== null) {
            bucket.expenseCents -= amount;
          } else {
            bucket.incomeCents += amount;
          }
        } else if (tx.accountFromId === account.id) {
          bucket.expenseCents += amount;
        }

        bucket.count += 1;
        buckets.set(key, bucket);
      }
    }

    return [...buckets.values()]
      .sort((left, right) => {
        const byMonth = left.month.localeCompare(right.month);
        return byMonth !== 0
          ? byMonth
          : left.currency.localeCompare(right.currency);
      })
      .map((bucket) => ({
        month: bucket.month,
        currency: bucket.currency,
        income: fromCents(bucket.incomeCents),
        expense: fromCents(bucket.expenseCents),
        count: bucket.count,
      }));
  }
}

function utcMonth(date: Date): string {
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${date.getUTCFullYear()}-${month}`;
}
