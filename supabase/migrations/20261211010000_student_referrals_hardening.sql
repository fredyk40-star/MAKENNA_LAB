-- MAKENNA LAB - harden student signup/referral tables (existing deployments)
--
-- Safe to run after 20261211000000_student_referrals.sql. Adds the trigger
-- function (in case a project missed it), tightens constraints/indexes, and
-- revokes direct anon/authenticated table access (defense in depth; RLS is
-- already enabled with no policies).

create or replace function public.set_student_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Ensure code format is explicit (no-op if already compliant).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'student_referral_codes_code_format_chk') then
    alter table public.student_referral_codes
      add constraint student_referral_codes_code_format_chk
      check (char_length(code) between 6 and 24 and code ~ '^[A-Za-z0-9_-]+$');
  end if;
end $$;

create unique index if not exists student_referral_codes_code_inviter_unique
  on public.student_referral_codes (code, inviter_child_id);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'student_referrals_code_inviter_fk') then
    alter table public.student_referrals
      add constraint student_referrals_code_inviter_fk
      foreign key (referral_code, inviter_child_id)
      references public.student_referral_codes (code, inviter_child_id)
      on delete restrict;
  end if;
end $$;

create index if not exists student_referrals_inviter_qualified_idx
  on public.student_referrals (inviter_child_id)
  where status = 'qualified';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'student_airtime_rewards_qualified_count_chk') then
    alter table public.student_airtime_rewards
      add constraint student_airtime_rewards_qualified_count_chk check (qualified_count >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'student_airtime_rewards_phone_format_chk') then
    alter table public.student_airtime_rewards
      add constraint student_airtime_rewards_phone_format_chk check (char_length(phone_number) between 8 and 20);
  end if;
end $$;

alter table public.student_referral_codes enable row level security;
alter table public.student_referrals enable row level security;
alter table public.student_airtime_rewards enable row level security;

revoke all on table public.student_accounts from anon, authenticated;
revoke all on table public.student_verification_tokens from anon, authenticated;
revoke all on table public.student_account_sessions from anon, authenticated;
revoke all on table public.student_referral_codes from anon, authenticated;
revoke all on table public.student_referrals from anon, authenticated;
revoke all on table public.student_airtime_rewards from anon, authenticated;
