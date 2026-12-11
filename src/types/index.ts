export interface Profile {
  id: string;
  name: string;
  email: string | null;
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  currency: string;
  invite_code: string;
  created_by: string;
  created_at: string;
}

export interface GroupMember {
  group_id: string;
  user_id: string;
  role: 'owner' | 'member';
  joined_at: string;
  profile: Profile;
}

export interface ExpenseSplit {
  expense_id: string;
  user_id: string;
  share_cents: number;
}

export interface Expense {
  id: string;
  group_id: string;
  title: string;
  amount_cents: number;
  paid_by: string;
  expense_date: string;
  created_by: string;
  created_at: string;
  splits: ExpenseSplit[];
}

export interface MemberBalance {
  userId: string;
  name: string;
  totalPaidCents: number;
  totalShareCents: number;
  /** Positive = others owe this person; Negative = this person owes others. */
  netCents: number;
}

export interface SettlementTransfer {
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  amountCents: number;
}
