import { Prisma, TransactionStatus } from '../generated/prisma/client.js';

export type LedgerTx = {
  id: number;
  accountFromId: number | null;
  accountToId: number | null;
  amount: Prisma.Decimal;
  status: TransactionStatus;
  parentId: number | null;
  createdAt: Date;
};

export type OutgoingTx = LedgerTx & {
  children: LedgerTx[];
};

export function toCents(amount: Prisma.Decimal): number {
  return Math.round(Number(amount.toFixed(2)) * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function balanceCents(
  incoming: LedgerTx[],
  outgoing: LedgerTx[],
): number {
  let cents = 0;

  for (const tx of incoming) {
    if (tx.status === TransactionStatus.COMPLETED) {
      cents += toCents(tx.amount);
    }
  }

  for (const tx of outgoing) {
    if (tx.status === TransactionStatus.COMPLETED) {
      cents -= toCents(tx.amount);
    }
  }

  return cents;
}

export function heldCents(outgoing: OutgoingTx[]): number {
  let cents = 0;

  for (const tx of outgoing) {
    if (tx.status !== TransactionStatus.HELD) {
      continue;
    }

    if (
      tx.children.some((child) => child.status === TransactionStatus.FAILED)
    ) {
      continue;
    }

    const captured = tx.children
      .filter((child) => child.status === TransactionStatus.COMPLETED)
      .reduce((sum, child) => sum + toCents(child.amount), 0);

    cents += Math.max(0, toCents(tx.amount) - captured);
  }

  return cents;
}

export function availableCents(
  incoming: LedgerTx[],
  outgoing: OutgoingTx[],
): number {
  return balanceCents(incoming, outgoing) - heldCents(outgoing);
}
