-- TripSplit Supabase Schema
-- Run this entire script in your Supabase project's SQL Editor.

-- 1. Profiles (mirrors auth.users for display names inside groups)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text,
  mobile_number text check (mobile_number is null or mobile_number ~ '^[0-9]{10}$'),
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_mobile_number_unique
  on public.profiles (mobile_number)
  where mobile_number is not null;

create unique index if not exists profiles_email_unique
  on public.profiles (lower(email))
  where email is not null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mobile text;
begin
  v_mobile := regexp_replace(coalesce(new.raw_user_meta_data ->> 'mobile_number', ''), '[^0-9]', '', 'g');
  if v_mobile !~ '^[0-9]{10}$' then
    v_mobile := null;
  end if;

  if v_mobile is not null and exists (
    select 1 from public.profiles p
    where p.mobile_number = v_mobile and p.id <> new.id
  ) then
    raise exception 'This mobile number is already registered with another account.';
  end if;

  if new.email is not null and exists (
    select 1 from public.profiles p
    where lower(p.email) = lower(new.email) and p.id <> new.id
  ) then
    raise exception 'This email address is already registered with another account.';
  end if;

  insert into public.profiles (id, name, email, mobile_number)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(coalesce(new.email, 'Traveler'), '@', 1)
    ),
    new.email,
    v_mobile
  )
  on conflict (id) do update
    set name = coalesce(nullif(trim(excluded.name), ''), public.profiles.name),
        email = coalesce(excluded.email, public.profiles.email),
        mobile_number = coalesce(excluded.mobile_number, public.profiles.mobile_number);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Groups
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  description text,
  currency text not null default 'INR',
  invite_code text unique not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 3. Group Members
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  is_pinned boolean not null default false,
  is_favorite boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

-- 4. Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  amount_cents integer not null check (amount_cents > 0),
  paid_by uuid not null references public.profiles(id),
  expense_date date not null default current_date,
  occurred_at timestamptz not null default now(),
  tags text[] not null default '{}',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id)
);

-- 5. Expense Splits
create table if not exists public.expense_splits (
  expense_id uuid not null references public.expenses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  share_cents integer not null check (share_cents >= 0),
  primary key (expense_id, user_id)
);

-- Helper function to check group membership without triggering RLS recursion
create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
  );
$$;

-- Helper to ensure the current auth user has a profile row
create or replace function public.ensure_current_profile()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_name text;
  v_mobile text;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select email, raw_user_meta_data ->> 'name', raw_user_meta_data ->> 'mobile_number'
  into v_email, v_name, v_mobile
  from auth.users
  where id = v_uid;

  v_mobile := regexp_replace(coalesce(v_mobile, ''), '[^0-9]', '', 'g');
  if v_mobile !~ '^[0-9]{10}$' then
    v_mobile := null;
  end if;

  insert into public.profiles (id, name, email, mobile_number)
  values (
    v_uid,
    coalesce(nullif(trim(v_name), ''), split_part(coalesce(v_email, 'Traveler'), '@', 1)),
    v_email,
    v_mobile
  )
  on conflict (id) do nothing;
end;
$$;

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;

-- Profiles policies
create policy "Users can view profiles in their groups or themselves"
  on public.profiles for select
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.group_members gm
      where gm.user_id = profiles.id
        and public.is_group_member(gm.group_id)
    )
  );

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (id = auth.uid());

create policy "Users can update own profile"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- Groups policies
create policy "Members can view their groups"
  on public.groups for select
  using (public.is_group_member(id));

create policy "Group owner can update group"
  on public.groups for update
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

create policy "Group owner can delete group"
  on public.groups for delete
  using (created_by = auth.uid());

-- Group members policies
create policy "Members can view group roster"
  on public.group_members for select
  using (public.is_group_member(group_id));

create policy "Members can update own pin and favorite status"
  on public.group_members for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Members can leave or owner can remove members"
  on public.group_members for delete
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.groups g
      where g.id = group_id and g.created_by = auth.uid()
    )
  );

-- Expenses policies
create policy "Members can view group expenses"
  on public.expenses for select
  using (public.is_group_member(group_id));

create policy "Members can delete own expenses or owner can delete any"
  on public.expenses for delete
  using (
    public.is_group_member(group_id)
    and (
      created_by = auth.uid()
      or exists (
        select 1 from public.groups g
        where g.id = group_id and g.created_by = auth.uid()
      )
    )
  );

-- Expense splits policies
create policy "Members can view splits for their group expenses"
  on public.expense_splits for select
  using (
    exists (
      select 1
      from public.expenses e
      where e.id = expense_id
        and public.is_group_member(e.group_id)
    )
  );

-- RPC: Update current user's profile enforcing unique email and mobile number
create or replace function public.update_own_profile(
  p_name text,
  p_mobile_number text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_mobile text;
  v_profile public.profiles;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if char_length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Display name cannot be empty';
  end if;

  v_mobile := nullif(regexp_replace(coalesce(p_mobile_number, ''), '[^0-9]', '', 'g'), '');
  if v_mobile is not null and v_mobile !~ '^[0-9]{10}$' then
    raise exception 'Mobile number must be exactly 10 digits';
  end if;

  select email into v_email from auth.users where id = v_uid;

  if v_mobile is not null and exists (
    select 1 from public.profiles p
    where p.mobile_number = v_mobile and p.id <> v_uid
  ) then
    raise exception 'This mobile number is already registered with another account.';
  end if;

  if v_email is not null and exists (
    select 1 from public.profiles p
    where lower(p.email) = lower(v_email) and p.id <> v_uid
  ) then
    raise exception 'This email address is already registered with another account.';
  end if;

  insert into public.profiles (id, name, email, mobile_number)
  values (v_uid, trim(p_name), v_email, v_mobile)
  on conflict (id) do update
    set name = excluded.name,
        email = coalesce(excluded.email, public.profiles.email),
        mobile_number = excluded.mobile_number
  returning * into v_profile;

  return v_profile;
end;
$$;

-- RPC: Exact 10-digit mobile number lookup (returns only id & name, no auto-suggest)
create or replace function public.find_user_by_exact_mobile(p_mobile text)
returns table (id uuid, name text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if coalesce(p_mobile, '') !~ '^[0-9]{10}$' then
    raise exception 'Mobile number must be exactly 10 digits';
  end if;

  return query
  select p.id, p.name
  from public.profiles p
  where p.mobile_number = p_mobile
  limit 1;
end;
$$;

-- RPC: Create group and add creator as owner atomically (plus optional initial members)
drop function if exists public.create_group_with_owner(text, text, text);

create or replace function public.create_group_with_owner(
  p_name text,
  p_description text default null,
  p_currency text default 'INR',
  p_member_ids uuid[] default '{}'
)
returns public.groups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_group public.groups;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if char_length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Group name is required';
  end if;

  perform public.ensure_current_profile();

  insert into public.groups (name, description, currency, created_by)
  values (trim(p_name), nullif(trim(coalesce(p_description, '')), ''), upper(coalesce(nullif(trim(p_currency), ''), 'INR')), v_uid)
  returning * into v_group;

  insert into public.group_members (group_id, user_id, role)
  values (v_group.id, v_uid, 'owner');

  insert into public.group_members (group_id, user_id, role)
  select v_group.id, uid, 'member'
  from unnest(coalesce(p_member_ids, '{}')) as uid
  where uid <> v_uid
    and exists (select 1 from public.profiles p where p.id = uid)
  on conflict (group_id, user_id) do nothing;

  return v_group;
end;
$$;

-- RPC: Join a group using its invite code
create or replace function public.join_group_by_invite(p_invite_code text)
returns public.groups
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_group public.groups;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  perform public.ensure_current_profile();

  select *
  into v_group
  from public.groups
  where upper(invite_code) = upper(trim(coalesce(p_invite_code, '')));

  if v_group.id is null then
    raise exception 'Invalid invite code';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (v_group.id, v_uid, 'member')
  on conflict (group_id, user_id) do nothing;

  return v_group;
end;
$$;

-- RPC: Create an expense and its splits atomically
drop function if exists public.create_expense_with_splits(uuid, text, integer, uuid, date, jsonb, text[]);

create or replace function public.create_expense_with_splits(
  p_group_id uuid,
  p_title text,
  p_amount_cents integer,
  p_paid_by uuid,
  p_expense_date date,
  p_splits jsonb,
  p_tags text[] default '{}',
  p_occurred_at timestamptz default null
)
returns public.expenses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_expense public.expenses;
  v_split_sum integer;
  v_tags text[];
  v_occurred_at timestamptz;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if not public.is_group_member(p_group_id) then
    raise exception 'You are not a member of this group';
  end if;

  if not exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = p_paid_by
  ) then
    raise exception 'Payer must be a member of this group';
  end if;

  if p_amount_cents is null or p_amount_cents <= 0 then
    raise exception 'Amount must be greater than zero';
  end if;

  if jsonb_typeof(p_splits) <> 'array' or jsonb_array_length(p_splits) = 0 then
    raise exception 'At least one split participant is required';
  end if;

  select coalesce(sum((item ->> 'share_cents')::integer), 0)
  into v_split_sum
  from jsonb_array_elements(p_splits) as item;

  if v_split_sum <> p_amount_cents then
    raise exception 'Split amounts (%) do not equal expense total (%)', v_split_sum, p_amount_cents;
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_splits) as item
    where not exists (
      select 1 from public.group_members gm
      where gm.group_id = p_group_id
        and gm.user_id = (item ->> 'user_id')::uuid
    )
  ) then
    raise exception 'All split participants must belong to the group';
  end if;

  select coalesce(array_agg(distinct cleaned), '{}')
  into v_tags
  from (
    select trim(t) as cleaned
    from unnest(coalesce(p_tags, '{}')) as t
    where length(trim(t)) > 0
  ) sub;

  v_occurred_at := coalesce(p_occurred_at, p_expense_date::timestamptz, now());

  insert into public.expenses (group_id, title, amount_cents, paid_by, expense_date, occurred_at, tags, created_by)
  values (
    p_group_id,
    trim(p_title),
    p_amount_cents,
    p_paid_by,
    coalesce(p_expense_date, (v_occurred_at at time zone 'UTC')::date),
    v_occurred_at,
    v_tags,
    v_uid
  )
  returning * into v_expense;

  insert into public.expense_splits (expense_id, user_id, share_cents)
  select
    v_expense.id,
    (item ->> 'user_id')::uuid,
    (item ->> 'share_cents')::integer
  from jsonb_array_elements(p_splits) as item;

  return v_expense;
end;
$$;

-- RPC: Soft-delete an expense while preserving delete history
create or replace function public.soft_delete_expense(p_expense_id uuid)
returns public.expenses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_expense public.expenses;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_expense
  from public.expenses
  where id = p_expense_id;

  if v_expense.id is null then
    raise exception 'Expense not found';
  end if;

  if not public.is_group_member(v_expense.group_id) then
    raise exception 'You are not a member of this group';
  end if;

  if v_expense.created_by <> v_uid and not exists (
    select 1 from public.groups g
    where g.id = v_expense.group_id and g.created_by = v_uid
  ) then
    raise exception 'Only the expense creator or group owner can delete this expense';
  end if;

  if v_expense.deleted_at is not null then
    return v_expense;
  end if;

  update public.expenses
  set deleted_at = now(),
      deleted_by = v_uid
  where id = p_expense_id
  returning * into v_expense;

  return v_expense;
end;
$$;

-- Grants for Supabase API roles (RLS policies still restrict per-row access)
grant usage on schema public to anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.groups to authenticated;
grant select, insert, delete on public.group_members to authenticated;
grant update (is_pinned, is_favorite) on public.group_members to authenticated;
grant select, insert, delete on public.expenses to authenticated;
grant select, insert, delete on public.expense_splits to authenticated;

grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.update_own_profile(text, text) to authenticated;
grant execute on function public.find_user_by_exact_mobile(text) to authenticated;
grant execute on function public.create_group_with_owner(text, text, text, uuid[]) to authenticated;
grant execute on function public.join_group_by_invite(text) to authenticated;
grant execute on function public.create_expense_with_splits(uuid, text, integer, uuid, date, jsonb, text[], timestamptz) to authenticated;
grant execute on function public.soft_delete_expense(uuid) to authenticated;

