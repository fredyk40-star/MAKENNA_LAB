-- MAKENNA LAB - student invite referrals and airtime reward claim
--
-- Tracks personal invite codes for logged-in students (MySQL child id) and
-- records which invited self-signup accounts verified using that code. The
-- inviter (and only the inviter) can claim an airtime reward after enough
-- verified invites.
--
-- Security: RLS is enabled with no policies. The app uses the Supabase service
-- role on trusted servers only. Revoke direct table access from anon/authenticated.

create or replace function public.set_student_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.student_referral_codes (
  inviter_child_id text primary key,
  inviter_student_account_id uuid references public.student_accounts (id) on delete set null,
  code text not null,
  created_at timestamptz not null default now(),
  constraint student_referral_codes_code_unique unique (code),
  constraint student_referral_codes_code_inviter_unique unique (code, inviter_child_id),
  constraint student_referral_codes_code_format_chk
    check (char_length(code) between 6 and 24 and code ~ '^[A-Za-z0-9_-]+$')
);

comment on table public.student_referral_codes is 'Personal invite code for a student (keyed by MySQL child id).';
comment on column public.student_referral_codes.inviter_child_id is 'MySQL children.id of the inviter.';
comment on column public.student_referral_codes.code is 'Short shareable referral code used in the signup link.';

create table if not exists public.student_referrals (
  id uuid primary key default gen_random_uuid(),
  inviter_child_id text not null,
  invitee_student_account_id uuid not null references public.student_accounts (id) on delete cascade,
  referral_code text not null,
  status text not null default 'pending_verification',
  qualified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_referrals_invitee_unique unique (invitee_student_account_id),
  constraint student_referrals_status_chk
    check (status in ('pending_verification', 'qualified', 'rejected')),
  constraint student_referrals_code_inviter_fk
    foreign key (referral_code, inviter_child_id)
    references public.student_referral_codes (code, inviter_child_id)
    on delete restrict
);

-- Supports the real count query: WHERE inviter_child_id = ? AND status = 'qualified'
create index if not exists student_referrals_inviter_qualified_idx
  on public.student_referrals (inviter_child_id)
  where status = 'qualified';

comment on table public.student_referrals is 'One row per invited signup; becomes qualified when the invitee verifies email.';
comment on column public.student_referrals.inviter_child_id is 'MySQL children.id of the inviter (reward owner).';

drop trigger if exists student_referrals_set_updated_at on public.student_referrals;
create trigger student_referrals_set_updated_at
before update on public.student_referrals
for each row execute function public.set_student_updated_at();

create table if not exists public.student_airtime_rewards (
  id uuid primary key default gen_random_uuid(),
  inviter_child_id text not null,
  inviter_student_account_id uuid references public.student_accounts (id) on delete set null,
  qualified_count integer not null,
  phone_number text not null,
  status text not null default 'pending',
  claimed_at timestamptz not null default now(),
  fulfilled_at timestamptz,
  fulfilled_by text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_airtime_rewards_inviter_unique unique (inviter_child_id),
  constraint student_airtime_rewards_status_chk
    check (status in ('pending', 'sent', 'cancelled')),
  constraint student_airtime_rewards_qualified_count_chk
    check (qualified_count >= 0),
  constraint student_airtime_rewards_phone_format_chk
    check (char_length(phone_number) between 8 and 20)
);

comment on table public.student_airtime_rewards is 'Airtime reward claim submitted by the inviter after reaching the invite goal.';
comment on column public.student_airtime_rewards.phone_number is 'Inviter-provided phone number for airtime delivery (PII, server-only).';
comment on column public.student_airtime_rewards.qualified_count is 'Snapshot of qualified referrals at claim time; authoritative count is student_referrals rows.';

drop trigger if exists student_airtime_rewards_set_updated_at on public.student_airtime_rewards;
create trigger student_airtime_rewards_set_updated_at
before update on public.student_airtime_rewards
for each row execute function public.set_student_updated_at();

alter table public.student_accounts
  add column if not exists referred_by_code text,
  add column if not exists referred_by_child_id text;

comment on column public.student_accounts.referred_by_code is 'Referral code used at signup, if any.';
comment on column public.student_accounts.referred_by_child_id is 'Inviter child id resolved from referral code at signup.';

-- Atomic claim: counts qualified referrals, enforces goal, prevents double-claim.
-- Callable by service role only (execute revoked from public/anon/authenticated).
create or replace function public.claim_student_airtime_reward(
  p_inviter_child_id text,
  p_inviter_student_account_id uuid,
  p_phone_number text,
  p_goal integer
)
returns table (
  inviter_child_id text,
  inviter_student_account_id uuid,
  qualified_count integer,
  phone_number text,
  status text,
  claimed_at timestamptz
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_goal < 1 then
    raise exception 'invalid_goal' using errcode = '22023';
  end if;

  select count(*)::integer into v_count
  from public.student_referrals sr
  where sr.inviter_child_id = p_inviter_child_id and sr.status = 'qualified';

  if v_count < p_goal then
    raise exception 'not_eligible:%', v_count using errcode = 'P0001';
  end if;

  insert into public.student_airtime_rewards (
    inviter_child_id, inviter_student_account_id, qualified_count, phone_number, status
  ) values (
    p_inviter_child_id, p_inviter_student_account_id, v_count, p_phone_number, 'pending'
  )
  on conflict on constraint student_airtime_rewards_inviter_unique do nothing;

  return query
  select
    r.inviter_child_id,
    r.inviter_student_account_id,
    r.qualified_count,
    r.phone_number,
    r.status,
    r.claimed_at
  from public.student_airtime_rewards r
  where r.inviter_child_id = p_inviter_child_id;
end;
$$;

alter table public.student_referral_codes enable row level security;
alter table public.student_referrals enable row level security;
alter table public.student_airtime_rewards enable row level security;

-- Defense in depth: service role is used by the server; block direct client roles.
revoke all on table public.student_referral_codes from anon, authenticated;
revoke all on table public.student_referrals from anon, authenticated;
revoke all on table public.student_airtime_rewards from anon, authenticated;
revoke all on function public.claim_student_airtime_reward(text, uuid, text, integer) from public, anon, authenticated;
grant execute on function public.claim_student_airtime_reward(text, uuid, text, integer) to service_role;
