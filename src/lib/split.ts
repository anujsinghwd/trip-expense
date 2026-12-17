import type {
  Expense,
  GroupMember,
  MemberBalance,
  SettlementTransfer,
} from '../types';

export interface SplitShare {
  user_id: string;
  share_cents: number;
}

/**
 * Splits an integer cent amount equally among participants.
 * Any remainder cents are distributed 1 cent at a time to the first participants
 * so the sum of shares always equals `amountCents`.
 */
export function splitEqually(
  amountCents: number,
  participantIds: string[],
): SplitShare[] {
  if (participantIds.length === 0 || amountCents <= 0) {
    return [];
  }

  const base = Math.floor(amountCents / participantIds.length);
  const remainder = amountCents % participantIds.length;

  return participantIds.map((userId, index) => ({
    user_id: userId,
    share_cents: base + (index < remainder ? 1 : 0),
  }));
}

/**
 * Computes each group member's total paid, total owed share, and net balance.
 */
export function calculateBalances(
  members: GroupMember[],
  expenses: Expense[],
): MemberBalance[] {
  const byUser = new Map<string, MemberBalance>();

  for (const member of members) {
    byUser.set(member.user_id, {
      userId: member.user_id,
      name: member.profile.name,
      totalPaidCents: 0,
      totalShareCents: 0,
      netCents: 0,
    });
  }

  for (const expense of expenses) {
    if (expense.deleted_at) continue;

    const payer = byUser.get(expense.paid_by);
    if (payer) {
      payer.totalPaidCents += expense.amount_cents;
      payer.netCents += expense.amount_cents;
    }

    for (const split of expense.splits) {
      const participant = byUser.get(split.user_id);
      if (participant) {
        participant.totalShareCents += split.share_cents;
        participant.netCents -= split.share_cents;
      }
    }
  }

  return Array.from(byUser.values()).sort((a, b) => b.netCents - a.netCents);
}

/**
 * Computes minimal settlement transfers ("who needs to give how much to whom")
 * using a greedy match between largest debtors and largest creditors.
 */
export function calculateSettlements(
  balances: MemberBalance[],
): SettlementTransfer[] {
  const debtors = balances
    .filter((b) => b.netCents < 0)
    .map((b) => ({ userId: b.userId, name: b.name, amount: -b.netCents }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.netCents > 0)
    .map((b) => ({ userId: b.userId, name: b.name, amount: b.netCents }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settled = Math.min(debtor.amount, creditor.amount);

    if (settled > 0) {
      transfers.push({
        fromUserId: debtor.userId,
        fromName: debtor.name,
        toUserId: creditor.userId,
        toName: creditor.name,
        amountCents: settled,
      });
    }

    debtor.amount -= settled;
    creditor.amount -= settled;

    if (debtor.amount === 0) i += 1;
    if (creditor.amount === 0) j += 1;
  }

  return transfers;
}

/**
 * Formats integer cents as localized currency (e.g. 1250, 'USD' -> '$12.50').
 */
export function formatMoney(cents: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(cents / 100);
  } catch {
    return `${currency} ${(cents / 100).toFixed(2)}`;
  }
}

/**
 * Parses a decimal string into positive integer cents, or null if invalid.
 */
export function parseMoneyToCents(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const cents = Math.round(Number(trimmed) * 100);
  return Number.isFinite(cents) && cents > 0 ? cents : null;
}
