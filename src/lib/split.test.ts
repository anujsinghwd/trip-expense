import { describe, expect, it } from 'vitest';
import {
  calculateBalances,
  calculateSettlements,
  parseMoneyToCents,
  splitEqually,
} from './split';
import type { Expense, GroupMember } from '../types';

const makeMember = (id: string, name: string): GroupMember => ({
  group_id: 'g1',
  user_id: id,
  role: 'member',
  joined_at: '2026-01-01T00:00:00Z',
  profile: { id, name, email: `${id}@example.com` },
});

describe('splitEqually', () => {
  it('distributes remainder cents evenly so sum matches total', () => {
    const splits = splitEqually(1000, ['u1', 'u2', 'u3']);
    expect(splits).toEqual([
      { user_id: 'u1', share_cents: 334 },
      { user_id: 'u2', share_cents: 333 },
      { user_id: 'u3', share_cents: 333 },
    ]);
    expect(splits.reduce((acc, s) => acc + s.share_cents, 0)).toBe(1000);
  });

  it('returns empty array when no participants or non-positive amount', () => {
    expect(splitEqually(1000, [])).toEqual([]);
    expect(splitEqually(0, ['u1'])).toEqual([]);
  });
});

describe('calculateBalances and calculateSettlements', () => {
  it('computes net balances and minimal transfers for a trip', () => {
    const members = [
      makeMember('alice', 'Alice'),
      makeMember('bob', 'Bob'),
      makeMember('charlie', 'Charlie'),
    ];

    const expenses: Expense[] = [
      {
        id: 'e1',
        group_id: 'g1',
        title: 'Hotel',
        amount_cents: 9000,
        paid_by: 'alice',
        expense_date: '2026-05-01',
        created_by: 'alice',
        created_at: '2026-05-01T10:00:00Z',
        splits: [
          { expense_id: 'e1', user_id: 'alice', share_cents: 3000 },
          { expense_id: 'e1', user_id: 'bob', share_cents: 3000 },
          { expense_id: 'e1', user_id: 'charlie', share_cents: 3000 },
        ],
      },
      {
        id: 'e2',
        group_id: 'g1',
        title: 'Dinner',
        amount_cents: 3000,
        paid_by: 'bob',
        expense_date: '2026-05-01',
        created_by: 'bob',
        created_at: '2026-05-01T20:00:00Z',
        splits: [
          { expense_id: 'e2', user_id: 'alice', share_cents: 1000 },
          { expense_id: 'e2', user_id: 'bob', share_cents: 1000 },
          { expense_id: 'e2', user_id: 'charlie', share_cents: 1000 },
        ],
      },
    ];

    const balances = calculateBalances(members, expenses);
    const byId = Object.fromEntries(balances.map((b) => [b.userId, b]));

    expect(byId.alice.netCents).toBe(5000);
    expect(byId.bob.netCents).toBe(-1000);
    expect(byId.charlie.netCents).toBe(-4000);

    const settlements = calculateSettlements(balances);
    expect(settlements).toEqual([
      {
        fromUserId: 'charlie',
        fromName: 'Charlie',
        toUserId: 'alice',
        toName: 'Alice',
        amountCents: 4000,
      },
      {
        fromUserId: 'bob',
        fromName: 'Bob',
        toUserId: 'alice',
        toName: 'Alice',
        amountCents: 1000,
      },
    ]);
  });

  it('produces zero transfers when all balances are settled', () => {
    const members = [makeMember('a', 'A'), makeMember('b', 'B')];
    const expenses: Expense[] = [
      {
        id: 'e1',
        group_id: 'g1',
        title: 'Lunch',
        amount_cents: 2000,
        paid_by: 'a',
        expense_date: '2026-05-01',
        created_by: 'a',
        created_at: '2026-05-01T12:00:00Z',
        splits: [
          { expense_id: 'e1', user_id: 'a', share_cents: 1000 },
          { expense_id: 'e1', user_id: 'b', share_cents: 1000 },
        ],
      },
      {
        id: 'e2',
        group_id: 'g1',
        title: 'Settlement',
        amount_cents: 1000,
        paid_by: 'b',
        expense_date: '2026-05-02',
        created_by: 'b',
        created_at: '2026-05-02T12:00:00Z',
        splits: [{ expense_id: 'e2', user_id: 'a', share_cents: 1000 }],
      },
    ];

    const balances = calculateBalances(members, expenses);
    expect(calculateSettlements(balances)).toEqual([]);
  });

  it('reduces remaining settlement amount after a partial payment', () => {
    const members = [makeMember('a', 'A'), makeMember('b', 'B')];
    const expenses: Expense[] = [
      {
        id: 'e1',
        group_id: 'g1',
        title: 'Hotel',
        amount_cents: 2000000,
        paid_by: 'a',
        expense_date: '2026-05-01',
        created_by: 'a',
        created_at: '2026-05-01T12:00:00Z',
        splits: [
          { expense_id: 'e1', user_id: 'a', share_cents: 1000000 },
          { expense_id: 'e1', user_id: 'b', share_cents: 1000000 },
        ],
      },
      {
        id: 'e2',
        group_id: 'g1',
        title: 'Partial settlement: B to A',
        amount_cents: 300000,
        paid_by: 'b',
        expense_date: '2026-05-02',
        tags: ['Settlement'],
        created_by: 'b',
        created_at: '2026-05-02T12:00:00Z',
        splits: [{ expense_id: 'e2', user_id: 'a', share_cents: 300000 }],
      },
    ];

    const balances = calculateBalances(members, expenses);
    expect(calculateSettlements(balances)).toEqual([
      {
        fromUserId: 'b',
        fromName: 'B',
        toUserId: 'a',
        toName: 'A',
        amountCents: 700000,
      },
    ]);
  });

  it('ignores soft-deleted expenses in balances and settlements', () => {
    const members = [makeMember('a', 'A'), makeMember('b', 'B')];
    const expenses: Expense[] = [
      {
        id: 'e1',
        group_id: 'g1',
        title: 'Deleted Taxi',
        amount_cents: 2000,
        paid_by: 'a',
        expense_date: '2026-05-01',
        created_by: 'a',
        created_at: '2026-05-01T10:00:00Z',
        deleted_at: '2026-05-01T11:00:00Z',
        deleted_by: 'a',
        splits: [
          { expense_id: 'e1', user_id: 'a', share_cents: 1000 },
          { expense_id: 'e1', user_id: 'b', share_cents: 1000 },
        ],
      },
    ];

    const balances = calculateBalances(members, expenses);
    expect(balances.every((b) => b.netCents === 0)).toBe(true);
    expect(calculateSettlements(balances)).toEqual([]);
  });
});

describe('parseMoneyToCents', () => {
  it('parses valid currency inputs and rejects invalid ones', () => {
    expect(parseMoneyToCents('45.50')).toBe(4550);
    expect(parseMoneyToCents('100')).toBe(10000);
    expect(parseMoneyToCents('0')).toBeNull();
    expect(parseMoneyToCents('-5')).toBeNull();
    expect(parseMoneyToCents('12.345')).toBeNull();
  });
});
