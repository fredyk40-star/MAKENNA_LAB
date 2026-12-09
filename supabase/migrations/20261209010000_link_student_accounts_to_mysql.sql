-- MAKENNA LAB - link self-signup accounts to the MySQL learning schema
--
-- Run this once if you already ran 20261209000000_student_self_signup.sql
-- before the linking feature existed. New projects get these columns from the
-- original migration, and the `if not exists` guards make this file safe to
-- run on both fresh and existing databases.

alter table public.student_accounts
  add column if not exists mysql_child_id text,
  add column if not exists mysql_linked_at timestamptz;

create unique index if not exists student_accounts_mysql_child_unique
  on public.student_accounts (mysql_child_id)
  where mysql_child_id is not null;

comment on column public.student_accounts.mysql_child_id is
  'MySQL children.id created when the verified account was linked to the learning database.';
comment on column public.student_accounts.mysql_linked_at is
  'When the MySQL learning profile was created or adopted.';
