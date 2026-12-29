-- Dedicated Outdoor GPS Activity & Route Coordinate Storage (Strict Owner RLS)

create table if not exists public.calothrix_outdoor_activities (
  id text primary key check (char_length(btrim(id)) between 4 and 120),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date_iso text not null check (date_iso ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  activity_type text not null check (activity_type in ('walking', 'jogging', 'running')),
  distance_km numeric(8,3) not null check (distance_km >= 0 and distance_km <= 500),
  duration_seconds integer not null check (duration_seconds >= 1 and duration_seconds <= 86400),
  avg_speed_kmh numeric(6,2) not null check (avg_speed_kmh >= 0 and avg_speed_kmh <= 60),
  max_speed_kmh numeric(6,2) check (max_speed_kmh is null or (max_speed_kmh >= 0 and max_speed_kmh <= 60)),
  elevation_gain_m integer check (elevation_gain_m is null or (elevation_gain_m >= 0 and elevation_gain_m <= 20000)),
  calories_burned integer not null check (calories_burned >= 0 and calories_burned <= 20000),
  gps_mode text not null default 'gps' check (gps_mode in ('gps', 'indoor', 'simulated')),
  route_points jsonb not null default '[]'::jsonb check (jsonb_typeof(route_points) = 'array'),
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists calothrix_outdoor_activities_user_completed
  on public.calothrix_outdoor_activities (user_id, completed_at desc);

alter table public.calothrix_outdoor_activities enable row level security;

revoke all on public.calothrix_outdoor_activities from anon, authenticated;
grant select, insert, update, delete on public.calothrix_outdoor_activities to authenticated;

create policy outdoor_activities_select_own
  on public.calothrix_outdoor_activities
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy outdoor_activities_insert_own
  on public.calothrix_outdoor_activities
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy outdoor_activities_update_own
  on public.calothrix_outdoor_activities
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy outdoor_activities_delete_own
  on public.calothrix_outdoor_activities
  for delete
  to authenticated
  using (user_id = (select auth.uid()));
