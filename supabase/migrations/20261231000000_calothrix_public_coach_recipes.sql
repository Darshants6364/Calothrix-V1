-- Public Coach Profiles, Public Coach Recipes & Pre-Connection Coaching Inquiries
-- Food logs remain private until a user explicitly connects to a coach.

create table if not exists public.calothrix_public_coaches (
  coach_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  initials text not null,
  avatar_url text,
  headline text not null default '',
  location text not null default '',
  online_coaching boolean not null default true,
  languages text not null default '',
  specialties text[] not null default '{}',
  years_coaching integer,
  active_clients_count integer,
  bio text not null default '',
  certifications jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.calothrix_public_recipes (
  id text primary key,
  coach_id uuid not null references auth.users(id) on delete cascade,
  coach_name text not null,
  coach_initials text not null,
  coach_avatar_url text,
  name text not null,
  category text not null check (category in ('breakfast', 'lunch-dinner', 'snack')),
  prep_minutes integer not null default 15,
  serving text not null default '1 serving',
  ingredients_summary text not null default '',
  prep_steps text[] not null default '{}',
  coach_note text not null default '',
  image_url text,
  youtube_url text,
  kcal integer not null default 0,
  protein integer not null default 0,
  carbs integer not null default 0,
  fat integer not null default 0,
  fibre integer not null default 0,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.calothrix_coaching_inquiries (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  coach_name text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text not null,
  user_initials text not null,
  recipe_id text,
  recipe_name text,
  goal_summary text,
  status text not null default 'open' check (status in ('open', 'connected', 'closed')),
  messages jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  unique (coach_id, user_id)
);

alter table public.calothrix_public_coaches enable row level security;
alter table public.calothrix_public_recipes enable row level security;
alter table public.calothrix_coaching_inquiries enable row level security;

-- Everyone signed in can browse public coach profiles and public recipes
create policy "public_coaches_read" on public.calothrix_public_coaches
  for select using (true);
create policy "public_coaches_write_own" on public.calothrix_public_coaches
  for all using (auth.uid() = coach_id) with check (auth.uid() = coach_id);

create policy "public_recipes_read" on public.calothrix_public_recipes
  for select using (true);
create policy "public_recipes_write_own" on public.calothrix_public_recipes
  for all using (auth.uid() = coach_id) with check (auth.uid() = coach_id);

-- Pre-connection coaching inquiries are private to the user and coach only
create policy "inquiries_read_participants" on public.calothrix_coaching_inquiries
  for select using (auth.uid() = user_id or auth.uid() = coach_id);
create policy "inquiries_insert_user" on public.calothrix_coaching_inquiries
  for insert with check (auth.uid() = user_id);
create policy "inquiries_update_participants" on public.calothrix_coaching_inquiries
  for update using (auth.uid() = user_id or auth.uid() = coach_id)
  with check (auth.uid() = user_id or auth.uid() = coach_id);
