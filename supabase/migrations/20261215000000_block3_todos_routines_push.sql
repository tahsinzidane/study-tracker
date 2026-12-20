-- Block 3 — Todos, daily routines, and push tokens.
--
-- Apply with the Supabase CLI (`supabase db push`) or paste into
-- Dashboard → SQL Editor. Before the cron job can fire, replace
-- <PROJECT_REF> below, store the cron secret in Vault
-- (Dashboard → Vault → create secret `cron_secret`), and deploy the
-- Edge Function with the same value as its CRON_SECRET secret:
--
--   supabase functions deploy daily-routine-notifications --no-verify-jwt
--   supabase secrets set CRON_SECRET=<same-secret>

create extension if not exists pgcrypto;
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.todos (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) > 0),
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_routines (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) > 0),
  time_of_day time not null,
  timezone text not null default 'UTC',
  reminder_enabled boolean not null default true,
  is_active boolean not null default true,
  -- Set by the Edge Function when it claims a send for `time_of_day` in the
  -- routine's timezone; prevents double-sends on overlapping cron runs.
  last_notified_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Idempotent for databases where daily_routines was created before the
-- optional-reminder column existed.
alter table public.daily_routines
  add column if not exists reminder_enabled boolean not null default true;

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_push_token text not null unique,
  platform text not null default 'unknown',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists todos_user_idx on public.todos (user_id, created_at);
create index if not exists daily_routines_due_idx
  on public.daily_routines (is_active, time_of_day);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists todos_set_updated_at on public.todos;
create trigger todos_set_updated_at
  before update on public.todos
  for each row execute function public.set_updated_at();

drop trigger if exists daily_routines_set_updated_at on public.daily_routines;
create trigger daily_routines_set_updated_at
  before update on public.daily_routines
  for each row execute function public.set_updated_at();

drop trigger if exists push_tokens_set_updated_at on public.push_tokens;
create trigger push_tokens_set_updated_at
  before update on public.push_tokens
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: every row is private to its owner.
-- ---------------------------------------------------------------------------

alter table public.todos enable row level security;
alter table public.daily_routines enable row level security;
alter table public.push_tokens enable row level security;

drop policy if exists "todos_select_own" on public.todos;
create policy "todos_select_own" on public.todos
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "todos_insert_own" on public.todos;
create policy "todos_insert_own" on public.todos
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "todos_update_own" on public.todos;
create policy "todos_update_own" on public.todos
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "todos_delete_own" on public.todos;
create policy "todos_delete_own" on public.todos
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "daily_routines_select_own" on public.daily_routines;
create policy "daily_routines_select_own" on public.daily_routines
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "daily_routines_insert_own" on public.daily_routines;
create policy "daily_routines_insert_own" on public.daily_routines
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "daily_routines_update_own" on public.daily_routines;
create policy "daily_routines_update_own" on public.daily_routines
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "daily_routines_delete_own" on public.daily_routines;
create policy "daily_routines_delete_own" on public.daily_routines
  for delete to authenticated using (auth.uid() = user_id);

drop policy if exists "push_tokens_select_own" on public.push_tokens;
create policy "push_tokens_select_own" on public.push_tokens
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "push_tokens_insert_own" on public.push_tokens;
create policy "push_tokens_insert_own" on public.push_tokens
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "push_tokens_update_own" on public.push_tokens;
create policy "push_tokens_update_own" on public.push_tokens
  for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "push_tokens_delete_own" on public.push_tokens;
create policy "push_tokens_delete_own" on public.push_tokens
  for delete to authenticated using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Cron: every minute, invoke the daily-routine-notifications Edge Function.
-- The function decides what is due (per-routine timezone) and sends via the
-- Expo Push API. Local DAILY notifications on-device remain the primary,
-- exact-time path; this is the cross-device/reinstall backup.
-- ---------------------------------------------------------------------------

select cron.unschedule('daily-routine-notifications-every-minute')
where exists (
  select 1 from cron.job where jobname = 'daily-routine-notifications-every-minute'
);

select cron.schedule(
  'daily-routine-notifications-every-minute',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://gbjbivvqidaqwuekzanx.supabase.co/functions/v1/daily-routine-notifications',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', coalesce(
        (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'),
        ''
      )
    ),
    body := '{}'::jsonb
  );
  $$
);
