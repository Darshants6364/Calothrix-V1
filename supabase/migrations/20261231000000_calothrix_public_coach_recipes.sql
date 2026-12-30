-- Public Coach Profiles, Public Coach Recipes & Pre-Connection Coaching Inquiries
-- Food logs remain private until a coach accepts the request / user explicitly connects.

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

create index if not exists calothrix_public_recipes_coach_idx
  on public.calothrix_public_recipes(coach_id, published_at desc);

create index if not exists calothrix_coaching_inquiries_coach_idx
  on public.calothrix_coaching_inquiries(coach_id, updated_at desc);

create index if not exists calothrix_coaching_inquiries_user_idx
  on public.calothrix_coaching_inquiries(user_id, updated_at desc);

alter table public.calothrix_public_coaches enable row level security;
alter table public.calothrix_public_recipes enable row level security;
alter table public.calothrix_coaching_inquiries enable row level security;

revoke all on public.calothrix_public_coaches, public.calothrix_public_recipes, public.calothrix_coaching_inquiries from anon, authenticated;
grant select, insert, update on public.calothrix_public_coaches to authenticated;
grant select, insert, update, delete on public.calothrix_public_recipes to authenticated;
grant select, insert, update on public.calothrix_coaching_inquiries to authenticated;

-- Everyone signed in can browse public coach profiles and public recipes
drop policy if exists "public_coaches_read" on public.calothrix_public_coaches;
drop policy if exists "public_coaches_write_own" on public.calothrix_public_coaches;
create policy "public_coaches_read" on public.calothrix_public_coaches
  for select to authenticated using (true);
create policy "public_coaches_write_own" on public.calothrix_public_coaches
  for all to authenticated
  using (
    auth.uid() = coach_id
    and exists (
      select 1
      from public.calothrix_user_roles r
      join public.calothrix_accounts a on a.user_id = r.user_id
      where r.user_id = (select auth.uid())
        and r.role = 'coach'
        and a.trainer_status = 'approved'
    )
  )
  with check (
    auth.uid() = coach_id
    and exists (
      select 1
      from public.calothrix_user_roles r
      join public.calothrix_accounts a on a.user_id = r.user_id
      where r.user_id = (select auth.uid())
        and r.role = 'coach'
        and a.trainer_status = 'approved'
    )
  );

drop policy if exists "public_recipes_read" on public.calothrix_public_recipes;
drop policy if exists "public_recipes_write_own" on public.calothrix_public_recipes;
create policy "public_recipes_read" on public.calothrix_public_recipes
  for select to authenticated using (true);
create policy "public_recipes_write_own" on public.calothrix_public_recipes
  for all to authenticated
  using (
    auth.uid() = coach_id
    and exists (
      select 1
      from public.calothrix_user_roles r
      join public.calothrix_accounts a on a.user_id = r.user_id
      where r.user_id = (select auth.uid())
        and r.role = 'coach'
        and a.trainer_status = 'approved'
    )
  )
  with check (
    auth.uid() = coach_id
    and exists (
      select 1
      from public.calothrix_user_roles r
      join public.calothrix_accounts a on a.user_id = r.user_id
      where r.user_id = (select auth.uid())
        and r.role = 'coach'
        and a.trainer_status = 'approved'
    )
  );

-- Public storage bucket for non-expiring public recipe thumbnails and coach avatars
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'calothrix-public',
  'calothrix-public',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp','image/gif','image/avif']
)
on conflict (id) do nothing;

drop policy if exists "calothrix_public_media_read" on storage.objects;
drop policy if exists "calothrix_public_media_write_own" on storage.objects;
create policy "calothrix_public_media_read"
  on storage.objects
  for select
  to public
  using (bucket_id = 'calothrix-public');

create policy "calothrix_public_media_write_own"
  on storage.objects
  for all
  to authenticated
  using (
    bucket_id = 'calothrix-public'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1
      from public.calothrix_user_roles r
      join public.calothrix_accounts a on a.user_id = r.user_id
      where r.user_id = (select auth.uid())
        and r.role = 'coach'
        and a.trainer_status = 'approved'
    )
  )
  with check (
    bucket_id = 'calothrix-public'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1
      from public.calothrix_user_roles r
      join public.calothrix_accounts a on a.user_id = r.user_id
      where r.user_id = (select auth.uid())
        and r.role = 'coach'
        and a.trainer_status = 'approved'
    )
  );

-- Pre-connection coaching inquiries are private to the user and coach only
drop policy if exists "inquiries_read_participants" on public.calothrix_coaching_inquiries;
drop policy if exists "inquiries_insert_user" on public.calothrix_coaching_inquiries;
drop policy if exists "inquiries_update_participants" on public.calothrix_coaching_inquiries;
create policy "inquiries_read_participants" on public.calothrix_coaching_inquiries
  for select to authenticated using (auth.uid() = user_id or auth.uid() = coach_id);
create policy "inquiries_insert_user" on public.calothrix_coaching_inquiries
  for insert to authenticated with check (auth.uid() = user_id);
create policy "inquiries_update_participants" on public.calothrix_coaching_inquiries
  for update to authenticated using (auth.uid() = user_id or auth.uid() = coach_id)
  with check (auth.uid() = user_id or auth.uid() = coach_id);

-- Accepting a coaching inquiry connects the user & coach and copies inquiry chat into calothrix_messages
create or replace function public.calothrix_accept_inquiry(p_inquiry_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inq public.calothrix_coaching_inquiries%rowtype;
  existing_coach uuid;
  msg jsonb;
  msg_sender uuid;
  msg_body text;
  msg_at timestamptz;
begin
  select * into inq from public.calothrix_coaching_inquiries where id = p_inquiry_id;
  if not found then
    raise exception 'Coaching inquiry not found';
  end if;
  if inq.coach_id <> auth.uid() then
    raise exception 'Only the target coach can accept this request';
  end if;
  if not exists (
    select 1
    from public.calothrix_user_roles r
    join public.calothrix_accounts a on a.user_id = r.user_id
    where r.user_id = auth.uid()
      and r.role = 'coach'
      and a.trainer_status = 'approved'
  ) then
    raise exception 'Approved trainer account required';
  end if;

  select coach_id into existing_coach from public.calothrix_links where client_id = inq.user_id;
  if existing_coach is not null and existing_coach <> inq.coach_id then
    raise exception 'This member is currently connected to another coach';
  end if;

  -- Ensure link exists if both accounts are registered in calothrix_accounts
  if exists (select 1 from public.calothrix_accounts where user_id = inq.user_id)
     and exists (select 1 from public.calothrix_accounts where user_id = inq.coach_id) then
    insert into public.calothrix_links(client_id, coach_id)
    values (inq.user_id, inq.coach_id)
    on conflict do nothing;

    -- Carry over inquiry messages once when moving from open -> connected
    if inq.status <> 'connected' and jsonb_typeof(inq.messages) = 'array' then
      for msg in select value from jsonb_array_elements(inq.messages)
      loop
        msg_body := btrim(coalesce(msg->>'body', ''));
        if char_length(msg_body) between 1 and 4000 then
          msg_sender := case when (msg->>'senderRole') = 'coach' then inq.coach_id else inq.user_id end;
          msg_at := coalesce(nullif(msg->>'createdAtISO', '')::timestamptz, now());
          insert into public.calothrix_messages(client_id, coach_id, sender_id, body, created_at)
          values (inq.user_id, inq.coach_id, msg_sender, msg_body, msg_at);
        end if;
      end loop;
    end if;
  end if;

  update public.calothrix_coaching_inquiries
  set status = 'connected', updated_at = now()
  where id = p_inquiry_id;
end;
$$;

revoke all on function public.calothrix_accept_inquiry(uuid) from public, anon;
grant execute on function public.calothrix_accept_inquiry(uuid) to authenticated;

notify pgrst, 'reload schema';
