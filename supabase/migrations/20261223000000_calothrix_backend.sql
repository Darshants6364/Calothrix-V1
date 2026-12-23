create table public.calothrix_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('client','coach')),
  display_name text not null,
  invite_code text unique check (invite_code is null or (role = 'coach' and length(invite_code) between 6 and 40))
);
create table public.calothrix_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  section text not null check(section in ('client','workspace')),
  payload jsonb not null check(jsonb_typeof(payload) = 'object'),
  primary key(user_id,section)
);
create table public.calothrix_links (
  client_id uuid primary key references public.calothrix_accounts(user_id) on delete cascade,
  coach_id uuid not null references public.calothrix_accounts(user_id) on delete cascade,
  unique(client_id,coach_id), check(client_id <> coach_id)
);
create index calothrix_links_coach on public.calothrix_links(coach_id);
create table public.calothrix_messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null, coach_id uuid not null,
  sender_id uuid not null default auth.uid(),
  body text not null check(char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key(client_id,coach_id) references public.calothrix_links(client_id,coach_id) on delete cascade
);
create index calothrix_messages_thread on public.calothrix_messages(client_id,coach_id,created_at desc);
create table public.calothrix_assignments (
  client_id uuid not null, coach_id uuid not null,
  kind text not null check(kind in ('nutrition','workout')),
  payload jsonb not null check(jsonb_typeof(payload) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (client_id,coach_id,kind),
  foreign key(client_id,coach_id) references public.calothrix_links(client_id,coach_id) on delete cascade
);
alter table public.calothrix_accounts enable row level security;
alter table public.calothrix_state enable row level security;
alter table public.calothrix_links enable row level security;
alter table public.calothrix_messages enable row level security;
alter table public.calothrix_assignments enable row level security;
revoke all on public.calothrix_accounts,public.calothrix_state,public.calothrix_links,public.calothrix_messages,public.calothrix_assignments from anon,authenticated;
grant select,insert,update on public.calothrix_accounts,public.calothrix_state to authenticated;
grant select,delete on public.calothrix_links to authenticated;
grant select,insert on public.calothrix_messages to authenticated;
grant select,insert,update on public.calothrix_assignments to authenticated;
create policy account_self on public.calothrix_accounts for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
revoke update on public.calothrix_accounts from authenticated;
grant update(display_name) on public.calothrix_accounts to authenticated;
create policy state_self on public.calothrix_state for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy link_read on public.calothrix_links for select to authenticated using((select auth.uid()) in (client_id,coach_id));
create policy link_delete on public.calothrix_links for delete to authenticated using((select auth.uid()) in (client_id,coach_id));
create policy msg_read on public.calothrix_messages for select to authenticated using((select auth.uid()) in (client_id,coach_id));
create policy msg_write on public.calothrix_messages for insert to authenticated with check(sender_id=(select auth.uid()) and sender_id in (client_id,coach_id) and exists(select 1 from public.calothrix_links l where l.client_id=calothrix_messages.client_id and l.coach_id=calothrix_messages.coach_id));
create policy assignment_read on public.calothrix_assignments for select to authenticated using((select auth.uid()) in (client_id,coach_id));
create policy assignment_insert on public.calothrix_assignments for insert to authenticated with check(coach_id=(select auth.uid()) and exists(select 1 from public.calothrix_links l where l.client_id=calothrix_assignments.client_id and l.coach_id=calothrix_assignments.coach_id));
create policy assignment_update on public.calothrix_assignments for update to authenticated using(coach_id=(select auth.uid())) with check(coach_id=(select auth.uid()) and exists(select 1 from public.calothrix_links l where l.client_id=calothrix_assignments.client_id and l.coach_id=calothrix_assignments.coach_id));
create function public.calothrix_connect(code text) returns void language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 if not exists(select 1 from public.calothrix_accounts where user_id=auth.uid() and role='client') then raise exception 'Client account required'; end if;
 select user_id into target from public.calothrix_accounts where role='coach' and invite_code=upper(btrim(code));
 if target is null then raise exception 'Trainer code not found'; end if;
 insert into public.calothrix_links(client_id,coach_id) values(auth.uid(),target) on conflict do nothing;
 if exists(select 1 from public.calothrix_links where client_id=auth.uid() and coach_id<>target) then raise exception 'Disconnect your current trainer first'; end if;
end; $$;
create function public.calothrix_network() returns table(client_id uuid,coach_id uuid,client_name text,coach_name text,tracking jsonb) language sql stable security definer set search_path='' as $$
 select l.client_id,l.coach_id,c.display_name,t.display_name,
 case when l.coach_id=auth.uid() and coalesce(s.payload->'userProfile'->>'profileVisibility','Trainer only') <> 'Private' then jsonb_build_object('goals',s.payload->'goals','mealsByDate',s.payload->'mealsByDate','waterDays',s.payload->'waterDays','weightEntries',coalesce((select jsonb_agg(entry - 'photoUrl' - 'imageUrl' - 'photoDataUrl') from jsonb_array_elements(case when jsonb_typeof(s.payload->'weightEntries')='array' then s.payload->'weightEntries' else '[]'::jsonb end) as entries(entry)),'[]'::jsonb),'completedWorkoutsByDate',s.payload->'completedWorkoutsByDate','workoutPlan',s.payload->'workoutPlan','trackedExercises',s.payload->'trackedExercises') else null end
 from public.calothrix_links l join public.calothrix_accounts c on c.user_id=l.client_id join public.calothrix_accounts t on t.user_id=l.coach_id left join public.calothrix_state s on s.user_id=l.client_id and s.section='client' where auth.uid() in (l.client_id,l.coach_id);
$$;
revoke all on function public.calothrix_connect(text),public.calothrix_network() from public,anon;
grant execute on function public.calothrix_connect(text),public.calothrix_network() to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('calothrix-private','calothrix-private',false,10485760,array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','image/avif','application/pdf']);
create policy calothrix_private_owner on storage.objects for all to authenticated using(bucket_id='calothrix-private' and (storage.foldername(name))[1]=(select auth.uid())::text) with check(bucket_id='calothrix-private' and (storage.foldername(name))[1]=(select auth.uid())::text);
