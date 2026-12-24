-- Multi-role RBAC & Subscription Architecture Migration (Backward-Compatible)
-- Preserves all existing auth.users, calothrix_accounts, calothrix_state, links, assignments, and messages.

-- 1. Extend public.calothrix_accounts as the central profile/account table
-- Keep existing `role` column intact for backward compatibility until all clients migrate.
alter table public.calothrix_accounts
  add column if not exists avatar_url text,
  add column if not exists trainer_status text not null default 'none'
    check (trainer_status in ('none', 'pending', 'approved', 'rejected')),
  add column if not exists trainer_specialties jsonb not null default '[]'::jsonb,
  add column if not exists trainer_client_volume text,
  add column if not exists trainer_cert_issuer text,
  add column if not exists trainer_cert_license text,
  add column if not exists trainer_cert_file_name text,
  add column if not exists trainer_cert_path text,
  add column if not exists trainer_approved_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- Adjust invite_code constraint so a dual-role user (whose legacy accounts.role may be 'client' or 'coach')
-- can hold a valid coach invite_code when trainer_status is approved/pending.
alter table public.calothrix_accounts drop constraint if exists calothrix_accounts_invite_code_check;
alter table public.calothrix_accounts drop constraint if exists calothrix_accounts_check;
alter table public.calothrix_accounts
  add constraint calothrix_accounts_invite_code_check
  check (
    invite_code is null
    or (length(invite_code) between 6 and 40)
  );

-- Backfill existing coach accounts as approved trainers and copy any stored avatar URL
update public.calothrix_accounts a
set
  trainer_status = 'approved',
  trainer_approved_at = coalesce(a.trainer_approved_at, now()),
  avatar_url = coalesce(
    nullif(a.avatar_url, ''),
    (
      select nullif(s.payload->'userProfile'->>'avatarUrl', '')
      from public.calothrix_state s
      where s.user_id = a.user_id and s.section = 'client'
    )
  ),
  trainer_specialties = coalesce(
    nullif(a.trainer_specialties, '[]'::jsonb),
    coalesce(
      (
        select s.payload->'coachInfo'->'specialties'
        from public.calothrix_state s
        where s.user_id = a.user_id and s.section = 'client'
          and jsonb_typeof(s.payload->'coachInfo'->'specialties') = 'array'
      ),
      '[]'::jsonb
    )
  ),
  trainer_client_volume = coalesce(
    a.trainer_client_volume,
    (
      select s.payload->'coachInfo'->>'clientVolume'
      from public.calothrix_state s
      where s.user_id = a.user_id and s.section = 'client'
    )
  ),
  trainer_cert_issuer = coalesce(
    a.trainer_cert_issuer,
    (
      select s.payload->'coachInfo'->>'certIssuer'
      from public.calothrix_state s
      where s.user_id = a.user_id and s.section = 'client'
    )
  ),
  trainer_cert_license = coalesce(
    a.trainer_cert_license,
    (
      select s.payload->'coachInfo'->>'certLicense'
      from public.calothrix_state s
      where s.user_id = a.user_id and s.section = 'client'
    )
  ),
  trainer_cert_file_name = coalesce(
    a.trainer_cert_file_name,
    (
      select s.payload->'coachInfo'->>'certFileName'
      from public.calothrix_state s
      where s.user_id = a.user_id and s.section = 'client'
    )
  ),
  trainer_cert_path = coalesce(
    a.trainer_cert_path,
    (
      select s.payload->'coachInfo'->>'certificatePath'
      from public.calothrix_state s
      where s.user_id = a.user_id and s.section = 'client'
    )
  ),
  updated_at = now()
where a.role = 'coach';

update public.calothrix_accounts a
set
  avatar_url = coalesce(
    nullif(a.avatar_url, ''),
    (
      select nullif(s.payload->'userProfile'->>'avatarUrl', '')
      from public.calothrix_state s
      where s.user_id = a.user_id and s.section = 'client'
    )
  ),
  updated_at = now()
where a.role = 'client' and (a.avatar_url is null or a.avatar_url = '');

-- 2. Create public.calothrix_user_roles (supports multiple roles per Supabase auth user)
create table if not exists public.calothrix_user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('client', 'coach')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create index if not exists idx_calothrix_user_roles_role on public.calothrix_user_roles(role, user_id);

-- Migrate all existing users and roles safely
insert into public.calothrix_user_roles (user_id, role)
select user_id, role
from public.calothrix_accounts
where role in ('client', 'coach')
on conflict (user_id, role) do nothing;

alter table public.calothrix_user_roles enable row level security;
revoke all on public.calothrix_user_roles from public, anon, authenticated;
grant select on public.calothrix_user_roles to authenticated;
grant all on public.calothrix_user_roles to service_role;

drop policy if exists user_roles_self_read on public.calothrix_user_roles;
create policy user_roles_self_read
  on public.calothrix_user_roles
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- 3. Create public.calothrix_subscriptions (independent backend-verified Member entitlement)
create table if not exists public.calothrix_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'inactive' check (status in ('inactive', 'trialing', 'active', 'past_due', 'canceled')),
  plan_id text not null default 'free',
  plan_label text not null default 'Calothrix Free',
  provider text not null default 'none' check (provider in ('none', 'trial', 'stripe', 'apple', 'google', 'legacy')),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

-- Preserve existing paid Pro Member subscriptions from calothrix_state
insert into public.calothrix_subscriptions (user_id, status, plan_id, plan_label, provider, updated_at)
select
  r.user_id,
  'active',
  case
    when lower(coalesce(s.payload->'userProfile'->>'plan', '')) like '%annual%' then 'annual'
    else 'monthly'
  end,
  coalesce(nullif(s.payload->'userProfile'->>'plan', ''), 'Calothrix Pro'),
  'legacy',
  now()
from public.calothrix_user_roles r
join public.calothrix_state s
  on s.user_id = r.user_id and s.section = 'client'
where r.role = 'client'
  and lower(coalesce(s.payload->'userProfile'->>'plan', '')) like '%pro%'
on conflict (user_id) do nothing;

alter table public.calothrix_subscriptions enable row level security;
revoke all on public.calothrix_subscriptions from public, anon, authenticated;
grant select on public.calothrix_subscriptions to authenticated;
grant all on public.calothrix_subscriptions to service_role;

drop policy if exists subscriptions_self_read on public.calothrix_subscriptions;
create policy subscriptions_self_read
  on public.calothrix_subscriptions
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- 4. Lock down calothrix_accounts against client-side privilege escalation
-- Authenticated clients can read their own row and update display_name only;
-- account creation, role changes, trainer approval, and invite_code assignment happen via trusted backend.
revoke all on public.calothrix_accounts from anon, authenticated;
grant select on public.calothrix_accounts to authenticated;
grant update(display_name) on public.calothrix_accounts to authenticated;
grant all on public.calothrix_accounts to service_role;

drop policy if exists account_self on public.calothrix_accounts;
drop policy if exists account_self_select on public.calothrix_accounts;
drop policy if exists account_self_update on public.calothrix_accounts;

create policy account_self_select
  on public.calothrix_accounts
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy account_self_update
  on public.calothrix_accounts
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 5. Update assignment RLS policies to require verified coach role
drop policy if exists assignment_insert on public.calothrix_assignments;
create policy assignment_insert
  on public.calothrix_assignments
  for insert
  to authenticated
  with check (
    coach_id = (select auth.uid())
    and exists (
      select 1
      from public.calothrix_user_roles r
      join public.calothrix_accounts a on a.user_id = r.user_id
      where r.user_id = (select auth.uid())
        and r.role = 'coach'
        and a.trainer_status = 'approved'
    )
    and exists (
      select 1
      from public.calothrix_links l
      where l.client_id = calothrix_assignments.client_id
        and l.coach_id = calothrix_assignments.coach_id
    )
  );

drop policy if exists assignment_update on public.calothrix_assignments;
create policy assignment_update
  on public.calothrix_assignments
  for update
  to authenticated
  using (coach_id = (select auth.uid()))
  with check (
    coach_id = (select auth.uid())
    and exists (
      select 1
      from public.calothrix_user_roles r
      join public.calothrix_accounts a on a.user_id = r.user_id
      where r.user_id = (select auth.uid())
        and r.role = 'coach'
        and a.trainer_status = 'approved'
    )
    and exists (
      select 1
      from public.calothrix_links l
      where l.client_id = calothrix_assignments.client_id
        and l.coach_id = calothrix_assignments.coach_id
    )
  );

-- 6. Update calothrix_connect RPC to validate multi-role membership + approved coach status
create or replace function public.calothrix_connect(code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
begin
  if not exists (
    select 1
    from public.calothrix_user_roles r
    where r.user_id = auth.uid()
      and r.role = 'client'
  ) then
    raise exception 'Client account required';
  end if;

  select a.user_id
  into target
  from public.calothrix_accounts a
  join public.calothrix_user_roles r
    on r.user_id = a.user_id
   and r.role = 'coach'
  where a.trainer_status = 'approved'
    and a.invite_code = upper(btrim(code));

  if target is null then
    raise exception 'Trainer code not found';
  end if;

  if target = auth.uid() then
    raise exception 'You cannot connect to your own trainer invite code';
  end if;

  insert into public.calothrix_links (client_id, coach_id)
  values (auth.uid(), target)
  on conflict do nothing;

  if exists (
    select 1
    from public.calothrix_links
    where client_id = auth.uid()
      and coach_id <> target
  ) then
    raise exception 'Disconnect your current trainer first';
  end if;
end;
$$;

-- 7. Update peer avatar policy & network RPC to support independent workspace/account avatars
create or replace function public.calothrix_can_read_peer_avatar(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.calothrix_links l
    join public.calothrix_accounts peer_acc
      on peer_acc.user_id = (
        case
          when l.client_id = auth.uid() then l.coach_id
          when l.coach_id = auth.uid() then l.client_id
          else null
        end
      )
    left join public.calothrix_state sc
      on sc.user_id = peer_acc.user_id
     and sc.section = 'client'
    left join public.calothrix_state sw
      on sw.user_id = peer_acc.user_id
     and sw.section = 'workspace'
    where auth.uid() in (l.client_id, l.coach_id)
      and peer_acc.user_id::text = (storage.foldername(object_name))[1]
      and (
        nullif(peer_acc.avatar_url, '') = 'calothrix-media:' || object_name
        or nullif(sw.payload->'coachInfo'->>'avatarUrl', '') = 'calothrix-media:' || object_name
        or nullif(sc.payload->'userProfile'->>'avatarUrl', '') = 'calothrix-media:' || object_name
      )
  );
$$;

drop function if exists public.calothrix_network();
create function public.calothrix_network()
returns table(
  client_id uuid,
  coach_id uuid,
  client_name text,
  coach_name text,
  tracking jsonb,
  client_avatar text,
  coach_avatar text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    l.client_id,
    l.coach_id,
    c.display_name,
    t.display_name,
    case
      when l.coach_id = auth.uid()
        and exists (
          select 1
          from public.calothrix_user_roles cr
          where cr.user_id = auth.uid()
            and cr.role = 'coach'
        )
        and t.trainer_status = 'approved'
        and s.payload->'userProfile'->>'profileVisibility' = 'Trainer only'
      then
        (
          case
            when s.payload->'userProfile'->>'shareNutritionWithTrainer' = 'true'
            then jsonb_build_object(
              'goals', s.payload->'goals',
              'mealsByDate', s.payload->'mealsByDate',
              'waterDays', s.payload->'waterDays',
              'weightEntries', coalesce(
                (
                  select jsonb_agg(entry - 'photoDataUrl' - 'photoUrl' - 'imageUrl')
                  from jsonb_array_elements(
                    case
                      when jsonb_typeof(s.payload->'weightEntries') = 'array'
                      then s.payload->'weightEntries'
                      else '[]'::jsonb
                    end
                  ) as e(entry)
                ),
                '[]'::jsonb
              )
            )
            else '{}'::jsonb
          end
        ) || (
          case
            when s.payload->'userProfile'->>'shareWorkoutActivity' = 'true'
            then jsonb_build_object(
              'completedWorkoutsByDate', s.payload->'completedWorkoutsByDate',
              'workoutPlan', s.payload->'workoutPlan',
              'trackedExercises', s.payload->'trackedExercises'
            )
            else '{}'::jsonb
          end
        )
      else null
    end,
    coalesce(nullif(s.payload->'userProfile'->>'avatarUrl', ''), nullif(c.avatar_url, '')),
    coalesce(
      nullif(ts_ws.payload->'coachInfo'->>'avatarUrl', ''),
      nullif(t.avatar_url, ''),
      nullif(ts.payload->'userProfile'->>'avatarUrl', '')
    )
  from public.calothrix_links l
  join public.calothrix_accounts c on c.user_id = l.client_id
  join public.calothrix_accounts t on t.user_id = l.coach_id
  left join public.calothrix_state s on s.user_id = l.client_id and s.section = 'client'
  left join public.calothrix_state ts on ts.user_id = l.coach_id and ts.section = 'client'
  left join public.calothrix_state ts_ws on ts_ws.user_id = l.coach_id and ts_ws.section = 'workspace'
  where auth.uid() in (l.client_id, l.coach_id);
$$;

revoke all on function public.calothrix_connect(text), public.calothrix_network(), public.calothrix_can_read_peer_avatar(text) from public, anon;
grant execute on function public.calothrix_connect(text), public.calothrix_network(), public.calothrix_can_read_peer_avatar(text) to authenticated;

notify pgrst, 'reload schema';
