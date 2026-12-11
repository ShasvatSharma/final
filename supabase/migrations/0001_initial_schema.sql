-- ============================================================================
-- GDM Care Companion — Initial Supabase PostgreSQL Schema & RLS Policies
-- ============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper trigger function for updated_at timestamps
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles (1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  diet_target_weeks integer not null default 2 check (diet_target_weeks between 1 and 40),
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- Auto-create profile when a new user signs up in auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. ogtt_screenings
-- ----------------------------------------------------------------------------
create table if not exists public.ogtt_screenings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fasting_mg_dl numeric(6, 1) not null check (fasting_mg_dl >= 20 and fasting_mg_dl <= 600),
  one_hour_mg_dl numeric(6, 1) not null check (one_hour_mg_dl >= 20 and one_hour_mg_dl <= 600),
  two_hour_mg_dl numeric(6, 1) not null check (two_hour_mg_dl >= 20 and two_hour_mg_dl <= 600),
  is_gdm_flagged boolean not null,
  notes text,
  recorded_at timestamptz not null default timezone('utc'::text, now()),
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_ogtt_screenings_user_recorded
  on public.ogtt_screenings (user_id, recorded_at desc);

-- ----------------------------------------------------------------------------
-- 3. diet_plans
-- ----------------------------------------------------------------------------
create table if not exists public.diet_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  screening_id uuid references public.ogtt_screenings(id) on delete set null,
  guidelines_version text not null default 'mnt-v1',
  target_weeks integer not null default 2 check (target_weeks between 1 and 40),
  checked_guidelines jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default timezone('utc'::text, now()),
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_diet_plans_user_started
  on public.diet_plans (user_id, started_at desc);

-- ----------------------------------------------------------------------------
-- 4. glucose_readings
-- ----------------------------------------------------------------------------
create table if not exists public.glucose_readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  logged_date date not null,
  meal_slot text not null check (meal_slot in ('fasting', 'post_breakfast', 'post_lunch', 'post_dinner')),
  value_mg_dl numeric(6, 1) not null check (value_mg_dl >= 20 and value_mg_dl <= 600),
  notes text,
  recorded_at timestamptz not null default timezone('utc'::text, now()),
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_glucose_readings_user_date_slot
  on public.glucose_readings (user_id, logged_date desc, meal_slot);

-- ----------------------------------------------------------------------------
-- 5. charting_evaluations
-- ----------------------------------------------------------------------------
create table if not exists public.charting_evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('continue_mnt', 'consult_doctor')),
  fasting_count integer not null default 0 check (fasting_count >= 0),
  fasting_pass_count integer not null default 0 check (fasting_pass_count >= 0),
  post_meal_count integer not null default 0 check (post_meal_count >= 0),
  post_meal_under_120_count integer not null default 0 check (post_meal_under_120_count >= 0),
  post_meal_over_120_count integer not null default 0 check (post_meal_over_120_count >= 0),
  summary_json jsonb not null default '{}'::jsonb,
  evaluated_at timestamptz not null default timezone('utc'::text, now()),
  created_at timestamptz not null default timezone('utc'::text, now())
);

create index if not exists idx_charting_evaluations_user_evaluated
  on public.charting_evaluations (user_id, evaluated_at desc);

-- ============================================================================
-- Row-Level Security (RLS) Policies
-- Every user can strictly read, insert, update, and delete ONLY their own rows.
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.ogtt_screenings enable row level security;
alter table public.diet_plans enable row level security;
alter table public.glucose_readings enable row level security;
alter table public.charting_evaluations enable row level security;

-- profiles
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- ogtt_screenings
create policy "Users can view own ogtt screenings"
  on public.ogtt_screenings for select
  using (auth.uid() = user_id);

create policy "Users can insert own ogtt screenings"
  on public.ogtt_screenings for insert
  with check (auth.uid() = user_id);

create policy "Users can update own ogtt screenings"
  on public.ogtt_screenings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own ogtt screenings"
  on public.ogtt_screenings for delete
  using (auth.uid() = user_id);

-- diet_plans
create policy "Users can view own diet plans"
  on public.diet_plans for select
  using (auth.uid() = user_id);

create policy "Users can insert own diet plans"
  on public.diet_plans for insert
  with check (auth.uid() = user_id);

create policy "Users can update own diet plans"
  on public.diet_plans for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own diet plans"
  on public.diet_plans for delete
  using (auth.uid() = user_id);

-- glucose_readings
create policy "Users can view own glucose readings"
  on public.glucose_readings for select
  using (auth.uid() = user_id);

create policy "Users can insert own glucose readings"
  on public.glucose_readings for insert
  with check (auth.uid() = user_id);

create policy "Users can update own glucose readings"
  on public.glucose_readings for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own glucose readings"
  on public.glucose_readings for delete
  using (auth.uid() = user_id);

-- charting_evaluations
create policy "Users can view own charting evaluations"
  on public.charting_evaluations for select
  using (auth.uid() = user_id);

create policy "Users can insert own charting evaluations"
  on public.charting_evaluations for insert
  with check (auth.uid() = user_id);

create policy "Users can update own charting evaluations"
  on public.charting_evaluations for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own charting evaluations"
  on public.charting_evaluations for delete
  using (auth.uid() = user_id);
