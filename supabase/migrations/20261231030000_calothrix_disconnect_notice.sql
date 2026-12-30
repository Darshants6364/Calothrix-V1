-- Cleanly close invite-code requests when a client disconnects or switches coaches,
-- and record a one-time removal notice so the previous trainer sees a clear "removed"
-- popup rather than a phantom incoming request.

alter table public.calothrix_coaching_inquiries
  add column if not exists client_removed_at timestamptz;

-- Ensure re-entering an invite code later clears any previous client_removed_at marker
create or replace function public.calothrix_connect(code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target uuid;
  coach_display text;
  member_display text;
  member_initials text;
  member_goal text;
  name_parts text[];
  v_row public.calothrix_coaching_inquiries%rowtype;
begin
  if not exists (
    select 1
    from public.calothrix_user_roles r
    where r.user_id = auth.uid()
      and r.role = 'client'
  ) then
    raise exception 'Client account required';
  end if;

  if nullif(btrim(coalesce(code, '')), '') is null then
    raise exception 'Enter a valid trainer invite code';
  end if;

  select a.user_id, coalesce(nullif(btrim(a.display_name), ''), 'Coach')
  into target, coach_display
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
    raise exception 'You cannot send a request to your own trainer code';
  end if;

  select
    coalesce(nullif(btrim(a.display_name), ''), 'Member'),
    nullif(btrim(s.payload->'goals'->>'goalType'), '')
  into member_display, member_goal
  from public.calothrix_accounts a
  left join public.calothrix_state s
    on s.user_id = a.user_id
   and s.section = 'client'
  where a.user_id = auth.uid();

  member_display := coalesce(member_display, 'Member');
  name_parts := regexp_split_to_array(btrim(member_display), '\s+');
  if array_length(name_parts, 1) >= 2 then
    member_initials := upper(left(name_parts[1], 1) || left(name_parts[array_length(name_parts, 1)], 1));
  else
    member_initials := upper(coalesce(nullif(left(member_display, 2), ''), 'M'));
  end if;

  if exists (
    select 1
    from public.calothrix_links l
    where l.client_id = auth.uid()
      and l.coach_id = target
  ) then
    update public.calothrix_coaching_inquiries
    set status = 'connected', client_removed_at = null, updated_at = now()
    where coach_id = target and user_id = auth.uid();

    return jsonb_build_object(
      'status', 'already_connected',
      'coach_id', target,
      'coach_name', coach_display,
      'user_id', auth.uid(),
      'user_name', member_display,
      'user_initials', member_initials,
      'goal_summary', member_goal,
      'source', 'invite_code',
      'updated_at', now()
    );
  end if;

  insert into public.calothrix_coaching_inquiries (
    coach_id,
    coach_name,
    user_id,
    user_name,
    user_initials,
    goal_summary,
    source,
    status,
    client_removed_at,
    messages,
    updated_at
  )
  values (
    target,
    coach_display,
    auth.uid(),
    member_display,
    member_initials,
    member_goal,
    'invite_code',
    'pending_coach',
    null,
    '[]'::jsonb,
    now()
  )
  on conflict (coach_id, user_id) do update
  set
    coach_name = excluded.coach_name,
    user_name = excluded.user_name,
    user_initials = excluded.user_initials,
    goal_summary = coalesce(excluded.goal_summary, public.calothrix_coaching_inquiries.goal_summary),
    source = 'invite_code',
    client_removed_at = null,
    status = case
      when public.calothrix_coaching_inquiries.status in ('pending_user', 'invited')
        then 'pending_user'
      else 'pending_coach'
    end,
    updated_at = now()
  returning * into v_row;

  return jsonb_build_object(
    'status', v_row.status,
    'inquiry_id', v_row.id,
    'coach_id', v_row.coach_id,
    'coach_name', v_row.coach_name,
    'user_id', v_row.user_id,
    'user_name', v_row.user_name,
    'user_initials', v_row.user_initials,
    'goal_summary', v_row.goal_summary,
    'source', v_row.source,
    'updated_at', v_row.updated_at
  );
end;
$$;

-- Update calothrix_approve_coach so switching away from a coach closes empty invite_code threads
-- and records client_removed_at on that coach's inquiry row.
create or replace function public.calothrix_approve_coach(p_coach_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  inq public.calothrix_coaching_inquiries%rowtype;
  msg jsonb;
  msg_sender uuid;
  msg_body text;
  msg_at timestamptz;
begin
  if not exists (
    select 1
    from public.calothrix_user_roles r
    where r.user_id = auth.uid()
      and r.role = 'client'
  ) then
    raise exception 'Client account required';
  end if;

  if p_coach_id = auth.uid() then
    raise exception 'You cannot connect to your own coach account';
  end if;

  if not exists (
    select 1
    from public.calothrix_accounts a
    join public.calothrix_user_roles r
      on r.user_id = a.user_id
     and r.role = 'coach'
    where a.user_id = p_coach_id
      and a.trainer_status = 'approved'
  ) then
    raise exception 'Approved trainer account not found';
  end if;

  select * into inq
  from public.calothrix_coaching_inquiries
  where user_id = auth.uid()
    and coach_id = p_coach_id
  limit 1;

  if not found or inq.status not in ('pending_user', 'invited', 'connected') then
    raise exception 'Your trainer must accept your request before you approve connecting';
  end if;

  update public.calothrix_coaching_inquiries
  set
    status = case
      when source = 'invite_code' or coalesce(jsonb_array_length(messages), 0) = 0 then 'closed'
      else 'open'
    end,
    client_removed_at = now(),
    updated_at = now()
  where user_id = auth.uid()
    and coach_id <> p_coach_id
    and status = 'connected';

  delete from public.calothrix_links
  where client_id = auth.uid()
    and coach_id <> p_coach_id;

  insert into public.calothrix_links(client_id, coach_id)
  values (auth.uid(), p_coach_id)
  on conflict do nothing;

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

  update public.calothrix_coaching_inquiries
  set status = 'connected', client_removed_at = null, updated_at = now()
  where id = inq.id;
end;
$$;

-- Ensure accepting a request also clears any prior client_removed_at marker
create or replace function public.calothrix_accept_inquiry(p_inquiry_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  inq public.calothrix_coaching_inquiries%rowtype;
begin
  select * into inq from public.calothrix_coaching_inquiries where id = p_inquiry_id;
  if not found then
    raise exception 'Coaching request not found';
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

  if exists (
    select 1
    from public.calothrix_links l
    where l.client_id = inq.user_id
      and l.coach_id = inq.coach_id
  ) then
    update public.calothrix_coaching_inquiries
    set status = 'connected', client_removed_at = null, updated_at = now()
    where id = p_inquiry_id;
    return 'connected';
  end if;

  update public.calothrix_coaching_inquiries
  set status = 'pending_user', client_removed_at = null, updated_at = now()
  where id = p_inquiry_id;

  return 'pending_user';
end;
$$;

revoke all on function public.calothrix_accept_inquiry(uuid) from public, anon;
grant execute on function public.calothrix_accept_inquiry(uuid) to authenticated;

-- Called when a connected member disconnects/exits from their coach
create or replace function public.calothrix_disconnect_coach(p_coach_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.calothrix_links
  where client_id = auth.uid()
    and coach_id = p_coach_id;

  update public.calothrix_coaching_inquiries
  set
    status = case
      when source = 'invite_code' or coalesce(jsonb_array_length(messages), 0) = 0 then 'closed'
      else 'open'
    end,
    client_removed_at = now(),
    updated_at = now()
  where user_id = auth.uid()
    and coach_id = p_coach_id
    and status <> 'closed';
end;
$$;

revoke all on function public.calothrix_disconnect_coach(uuid) from public, anon;
grant execute on function public.calothrix_disconnect_coach(uuid) to authenticated;

-- Called by the trainer after dismissing the one-time "client removed" popup
create or replace function public.calothrix_ack_client_removed(p_inquiry_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.calothrix_coaching_inquiries
  set client_removed_at = null
  where id = p_inquiry_id
    and coach_id = auth.uid();
end;
$$;

revoke all on function public.calothrix_ack_client_removed(uuid) from public, anon;
grant execute on function public.calothrix_ack_client_removed(uuid) to authenticated;

notify pgrst, 'reload schema';
