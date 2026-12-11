import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { SplitShare } from '../lib/split';
import type { Expense, Group, GroupMember, Profile } from '../types';

export const queryKeys = {
  groups: (userId: string) => ['groups', userId] as const,
  groupDetail: (groupId: string) => ['group', groupId] as const,
};

export function useGroups(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.groups(userId ?? ''),
    enabled: Boolean(userId),
    queryFn: async (): Promise<Group[]> => {
      const { data, error } = await supabase
        .from('groups')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data ?? []) as Group[];
    },
  });
}

export interface GroupDetailData {
  group: Group;
  members: GroupMember[];
  expenses: Expense[];
}

export function useGroupDetail(groupId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.groupDetail(groupId ?? ''),
    enabled: Boolean(groupId),
    queryFn: async (): Promise<GroupDetailData> => {
      if (!groupId) throw new Error('Missing group id');

      const [groupRes, membersRes, expensesRes] = await Promise.all([
        supabase.from('groups').select('*').eq('id', groupId).single(),
        supabase
          .from('group_members')
          .select('group_id, user_id, role, joined_at, profile:profiles(id, name, email)')
          .eq('group_id', groupId)
          .order('joined_at', { ascending: true }),
        supabase
          .from('expenses')
          .select('*, splits:expense_splits(expense_id, user_id, share_cents)')
          .eq('group_id', groupId)
          .order('expense_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (groupRes.error) throw groupRes.error;
      if (membersRes.error) throw membersRes.error;
      if (expensesRes.error) throw expensesRes.error;

      const members: GroupMember[] = (membersRes.data ?? []).map((row) => ({
        group_id: row.group_id as string,
        user_id: row.user_id as string,
        role: row.role as 'owner' | 'member',
        joined_at: row.joined_at as string,
        profile: (Array.isArray(row.profile)
          ? row.profile[0]
          : row.profile) as Profile,
      }));

      return {
        group: groupRes.data as Group,
        members,
        expenses: (expensesRes.data ?? []) as Expense[],
      };
    },
  });
}

export function useCreateGroup(userId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      name: string;
      description?: string;
      currency: string;
    }): Promise<Group> => {
      const { data, error } = await supabase.rpc('create_group_with_owner', {
        p_name: input.name,
        p_description: input.description || null,
        p_currency: input.currency,
      });

      if (error) throw error;
      return data as Group;
    },
    onSuccess: () => {
      if (userId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.groups(userId) });
      }
    },
  });
}

export function useJoinGroup(userId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (inviteCode: string): Promise<Group> => {
      const { data, error } = await supabase.rpc('join_group_by_invite', {
        p_invite_code: inviteCode.trim(),
      });

      if (error) throw error;
      return data as Group;
    },
    onSuccess: (group) => {
      if (userId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.groups(userId) });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.groupDetail(group.id) });
    },
  });
}

export function useCreateExpense(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      title: string;
      amountCents: number;
      paidBy: string;
      expenseDate: string;
      splits: SplitShare[];
    }) => {
      const { data, error } = await supabase.rpc('create_expense_with_splits', {
        p_group_id: groupId,
        p_title: input.title,
        p_amount_cents: input.amountCents,
        p_paid_by: input.paidBy,
        p_expense_date: input.expenseDate,
        p_splits: input.splits,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.groupDetail(groupId) });
    },
  });
}

export function useDeleteExpense(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (expenseId: string) => {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', expenseId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.groupDetail(groupId) });
    },
  });
}
