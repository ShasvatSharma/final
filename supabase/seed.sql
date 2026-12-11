-- ============================================================================
-- GDM Care Companion — Sample Seed Data for Testing
-- ============================================================================
-- How to use:
-- 1. Create a user via Supabase Auth (or Sign Up in the app), or look up an
--    existing user's UUID in Authentication -> Users.
-- 2. Replace the demo_user_id UUID below if running manually in Supabase SQL Editor.
--    By default, this script picks the first user in auth.users if one exists,
--    or creates a local auth test user when run in local Supabase CLI (`supabase db reset`).
-- ============================================================================

do $$
declare
  v_user_id uuid;
  v_screening_id uuid := gen_random_uuid();
begin
  -- Try to reuse an existing user in auth.users
  select id into v_user_id from auth.users order by created_at asc limit 1;

  -- If no auth user exists yet (e.g. fresh local `supabase db reset`), create a demo user
  if v_user_id is null then
    v_user_id := '00000000-0000-0000-0000-000000000101'::uuid;
    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at
    )
    values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      'maya.demo@example.com',
      '$2a$10$7EqJtq98hPqEX7fNZaFWoOhi5L3i7dN3o0f.0f3qW1cQ8x1eR9m9S', -- placeholder hash
      timezone('utc'::text, now()),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Maya Sharma"}'::jsonb,
      timezone('utc'::text, now()),
      timezone('utc'::text, now())
    )
    on conflict (id) do nothing;
  end if;

  -- Profile
  insert into public.profiles (id, full_name, diet_target_weeks)
  values (v_user_id, 'Maya Sharma', 2)
  on conflict (id) do update
    set full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name);

  -- Sample Flagged OGTT Screening (Fasting 95 >= 92, 1hr 184 >= 180, 2hr 148 < 153)
  insert into public.ogtt_screenings (
    id, user_id, fasting_mg_dl, one_hour_mg_dl, two_hour_mg_dl, is_gdm_flagged, notes, recorded_at
  )
  values (
    v_screening_id,
    v_user_id,
    95,
    184,
    148,
    true,
    '24-week routine hospital 75g OGTT screening',
    timezone('utc'::text, now()) - interval '6 days'
  )
  on conflict do nothing;

  -- Active 2-Week MNT Diet Plan
  insert into public.diet_plans (
    user_id, screening_id, guidelines_version, target_weeks, checked_guidelines, started_at
  )
  values (
    v_user_id,
    v_screening_id,
    'mnt-v1',
    2,
    '[1, 2, 3, 4, 5, 6, 7, 8, 9]'::jsonb,
    timezone('utc'::text, now()) - interval '5 days'
  );

  -- Sample Home Blood Glucose Charting (2 full days of 4 readings/day -> 8 readings)
  insert into public.glucose_readings (user_id, logged_date, meal_slot, value_mg_dl, notes, recorded_at)
  values
    (v_user_id, (current_date - 4), 'fasting',        88, 'Woke up at 7:00 AM, well rested', timezone('utc'::text, now()) - interval '4 days'),
    (v_user_id, (current_date - 4), 'post_breakfast', 114, '2hr after vegetable poha + boiled egg', timezone('utc'::text, now()) - interval '4 days' + interval '3 hours'),
    (v_user_id, (current_date - 4), 'post_lunch',     118, '2hr after dal, 2 multigrain rotis, salad', timezone('utc'::text, now()) - interval '4 days' + interval '7 hours'),
    (v_user_id, (current_date - 4), 'post_dinner',    112, '2hr after grilled paneer + sauteed greens', timezone('utc'::text, now()) - interval '4 days' + interval '13 hours'),

    (v_user_id, (current_date - 1), 'fasting',        91, 'Morning fasting reading', timezone('utc'::text, now()) - interval '1 day'),
    (v_user_id, (current_date - 1), 'post_breakfast', 116, '2hr after besan chilla + curd', timezone('utc'::text, now()) - interval '1 day' + interval '3 hours'),
    (v_user_id, (current_date - 1), 'post_lunch',     124, 'Slightly larger rice portion today', timezone('utc'::text, now()) - interval '1 day' + interval '7 hours'),
    (v_user_id, (current_date - 1), 'post_dinner',    115, '2hr after lentil soup + tofu stir-fry', timezone('utc'::text, now()) - interval '1 day' + interval '13 hours');
end $$;
