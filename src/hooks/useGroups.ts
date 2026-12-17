import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { SplitShare } from '../lib/split';
import type {
  Expense,
  Group,
  GroupMember,
  GroupSummary,
  MemberLookupResult,
  Profile,
} from '../types';

export const queryKeys = {
  groups: (userId: string) => ['groups', userId] as const,
  groupDetail: (groupId: string) => ['group', groupId] as const,
  profile: (userId: string) => ['profile', userId] as const,
};

interface RawGroupRow extends Group {
  group_members?: Array<{
    user_id: string;
    is_pinned?: boolean;
    is_favorite?: boolean;
  }>;
  expenses?: Array<{
    amount_cents: number;
    paid_by: string;
    tags?: string[];
    deleted_at?: string | null;
    expense_splits?: Array<{ user_id: string; share_cents: number }>;
  }>;
}

export function useGroups(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.groups(userId ?? ''),
    enabled: Boolean(userId),
    queryFn: async (): Promise<GroupSummary[]> => {
      const { data, error } = await supabase
        .from('groups')
        .select(
          '*, group_members(user_id, is_pinned, is_favorite), expenses(amount_cents, paid_by, tags, deleted_at, expense_splits(user_id, share_cents))',
        )
        .order('created_at', { ascending: false });

      if (error) throw error;

      return ((data ?? []) as RawGroupRow[]).map((row) => {
        const activeExpenses = (row.expenses ?? []).filter(
          (e) => !e.deleted_at,
        );
        const myMembership = (row.group_members ?? []).find(
          (m) => m.user_id === userId,
        );
        let totalSpentCents = 0;
        let myNetCents = 0;

        for (const expense of activeExpenses) {
          const isSettlement = (expense.tags ?? []).includes('Settlement');
          if (!isSettlement) {
            totalSpentCents += expense.amount_cents;
          }
          if (expense.paid_by === userId) {
            myNetCents += expense.amount_cents;
          }
          for (const split of expense.expense_splits ?? []) {
            if (split.user_id === userId) {
              myNetCents -= split.share_cents;
            }
          }
        }

        return {
          id: row.id,
          name: row.name,
          description: row.description,
          currency: row.currency,
          invite_code: row.invite_code,
          created_by: row.created_by,
          created_at: row.created_at,
          memberCount: row.group_members?.length ?? 0,
          expenseCount: activeExpenses.length,
          totalSpentCents,
          myNetCents,
          isPinned: Boolean(myMembership?.is_pinned),
          isFavorite: Boolean(myMembership?.is_favorite),
        };
      });
    },
  });
}

export function useToggleGroupPreference(userId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      groupId: string;
      field: 'is_pinned' | 'is_favorite';
      value: boolean;
    }) => {
      if (!userId) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('group_members')
        .update({ [input.field]: input.value })
        .eq('group_id', input.groupId)
        .eq('user_id', userId);

      if (error) throw error;
    },
    onMutate: async (input) => {
      if (!userId) return;
      const key = queryKeys.groups(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<GroupSummary[]>(key);

      if (previous) {
        queryClient.setQueryData<GroupSummary[]>(
          key,
          previous.map((g) => {
            if (g.id !== input.groupId) return g;
            return input.field === 'is_pinned'
              ? { ...g, isPinned: input.value }
              : { ...g, isFavorite: input.value };
          }),
        );
      }

      return { previous };
    },
    onError: (_err, _input, context) => {
      if (userId && context?.previous) {
        queryClient.setQueryData(queryKeys.groups(userId), context.previous);
      }
    },
    onSettled: () => {
      if (userId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.groups(userId) });
      }
    },
  });
}

export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.profile(userId ?? ''),
    enabled: Boolean(userId),
    queryFn: async (): Promise<Profile | null> => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('id, name, email, mobile_number, created_at')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;
      return (data as Profile | null) ?? null;
    },
  });
}

export function useUpdateProfile(userId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      name: string;
      email: string | null;
      mobileNumber?: string | null;
    }) => {
      if (!userId) throw new Error('Not authenticated');
      const trimmed = input.name.trim();
      if (!trimmed) throw new Error('Name cannot be empty');

      const { error: profileError } = await supabase.rpc('update_own_profile', {
        p_name: trimmed,
        p_mobile_number: input.mobileNumber ?? null,
      });

      if (profileError) {
        if (profileError.code === '23505') {
          if (profileError.message.includes('email')) {
            throw new Error(
              'This email address is already registered with another account.',
            );
          }
          throw new Error(
            'This mobile number is already registered with another account.',
          );
        }
        throw profileError;
      }

      const { error: authError } = await supabase.auth.updateUser({
        data: {
          name: trimmed,
          mobile_number: input.mobileNumber ?? null,
        },
      });

      if (authError) throw authError;
    },
    onSuccess: () => {
      if (userId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) });
      }
      queryClient.invalidateQueries({ queryKey: ['group'] });
    },
  });
}

export function useFindUserByMobile() {
  return useMutation({
    mutationFn: async (mobile: string): Promise<MemberLookupResult | null> => {
      const { data, error } = await supabase.rpc('find_user_by_exact_mobile', {
        p_mobile: mobile,
      });

      if (error) throw error;
      const rows = (data ?? []) as MemberLookupResult[];
      return rows[0] ?? null;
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
          .select(
            'group_id, user_id, role, joined_at, profile:profiles(id, name, email)',
          )
          .eq('group_id', groupId)
          .order('joined_at', { ascending: true }),
        supabase
          .from('expenses')
          .select('*, splits:expense_splits(expense_id, user_id, share_cents)')
          .eq('group_id', groupId)
          .order('occurred_at', { ascending: false })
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
      memberIds?: string[];
    }): Promise<Group> => {
      const { data, error } = await supabase.rpc('create_group_with_owner', {
        p_name: input.name,
        p_description: input.description || null,
        p_currency: input.currency,
        p_member_ids: input.memberIds ?? [],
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
      queryClient.invalidateQueries({
        queryKey: queryKeys.groupDetail(group.id),
      });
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
      occurredAt?: string;
      splits: SplitShare[];
      tags?: string[];
    }) => {
      const { data, error } = await supabase.rpc('create_expense_with_splits', {
        p_group_id: groupId,
        p_title: input.title,
        p_amount_cents: input.amountCents,
        p_paid_by: input.paidBy,
        p_expense_date: input.expenseDate,
        p_splits: input.splits,
        p_tags: input.tags ?? [],
        p_occurred_at: input.occurredAt ?? new Date().toISOString(),
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.groupDetail(groupId) });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useDeleteExpense(groupId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (expenseId: string) => {
      const { error } = await supabase.rpc('soft_delete_expense', {
        p_expense_id: expenseId,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.groupDetail(groupId) });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}
