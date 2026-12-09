-- MAKENNA LAB - student self-signup (Supabase project)
--
-- This is the second database in the system. The existing TiDB/MySQL database
-- keeps lessons, XP, games, curriculum and teacher data. The tables below hold
-- the student-created signup, email verification tokens and sessions. When an
-- account is verified it is linked to a child profile in MySQL; Supabase stays
-- the source of truth for the signup details, username and PIN.
--
-- Run this file once in the Supabase SQL editor (or with `supabase db push`).
-- The application talks to these tables with the service-role key from the
-- server only; RLS is enabled with no public policies so anon/authenticated
-- clients cannot read or write them directly.

create extension if not exists pgcrypto;

create table if not exists public.student_accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  first_name text not null,
  last_name text,
  date_of_birth date not null,
  age_years integer not null check (age_years between 3 and 18),
  school_class text not null,
  teacher_class_id text,
  teacher_class_name text,
  learning_language text not null default 'en',
  learning_interests text[] not null default '{}'::text[],
  avatar_id text not null,
  username text not null,
  pin_hash text not null,
  status text not null default 'pending_verification'
    check (status in ('pending_verification', 'active', 'suspended')),
  failed_pin_attempts integer not null default 0,
  locked_until timestamptz,
  last_login_at timestamptz,
  consent_version text not null,
  consent_accepted_at timestamptz not null,
  consent_ip text,
  email_verified_at timestamptz,
  -- Set after the verified account is linked to a MySQL `children.id`.
  mysql_child_id text,
  mysql_linked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists student_accounts_email_unique
  on public.student_accounts (lower(email));
create unique index if not exists student_accounts_username_unique
  on public.student_accounts (lower(username));
create index if not exists student_accounts_status_idx
  on public.student_accounts (status);
create unique index if not exists student_accounts_mysql_child_unique
  on public.student_accounts (mysql_child_id)
  where mysql_child_id is not null;

create table if not exists public.student_verification_tokens (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_accounts (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists student_verification_tokens_student_idx
  on public.student_verification_tokens (student_id);

create table if not exists public.student_account_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.student_accounts (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists student_account_sessions_student_idx
  on public.student_account_sessions (student_id);
create index if not exists student_account_sessions_expires_idx
  on public.student_account_sessions (expires_at);

alter table public.student_accounts enable row level security;
alter table public.student_verification_tokens enable row level security;
alter table public.student_account_sessions enable row level security;

-- No policies are defined on purpose: only the service-role key (server-side)
-- may access these tables. Never expose SUPABASE_SERVICE_ROLE_KEY to a browser.
