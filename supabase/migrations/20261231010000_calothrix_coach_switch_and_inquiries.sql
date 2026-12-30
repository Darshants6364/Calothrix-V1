-- Allow multiple pre-coaching inquiries, non-blocking coach invites when a member
-- already has an active coach, and atomic one-tap coach switching.

alter table public.calothrix_coaching_inquiries
  drop constraint if exists calothrix_coaching_inquiries_status_check;

alter table public.calothrix_coaching_inquiries
  add constraint calothrix_coaching_inquiries_status_check
  check (status in ('open', 'invited', 'connected', 'closed'));

-- Replace calothrix_accept_inquiry so accepting an inquiry from a member who
-- already has another active coach marks the inquiry as 'invited' instead of throwing.
drop function if exists public.calothrix_accept_inquiry(uuid);

create function public.calothrix_accept_inquiry(p_inquiry_id uuid)
returns text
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

  select coach_id into existing_coach
  from public.calothrix_links
  where client_id = inq.user_id
  limit 1;

  if existing_coach is not null and existing_coach <> inq.coach_id then
    update public.calothrix_coaching_inquiries
    set status = 'invited', updated_at = now()
    where id = p_inquiry_id;
    return 'invited';
  end if;

  -- Ensure link exists if both accounts are registered in calothrix_accounts
  if exists (select 1 from public.calothrix_accounts where user_id = inq.user_id)
     and exists (select 1 from public.calothrix_accounts where user_id = inq.coach_id) then
    insert into public.calothrix_links(client_id, coach_id)
    values (inq.user_id, inq.coach_id)
    on conflict do nothing;

    -- Carry over inquiry messages once when moving from open/invited -> connected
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

  return 'connected';
end;
$$;

revoke all on function public.calothrix_accept_inquiry(uuid) from public, anon;
grant execute on function public.calothrix_accept_inquiry(uuid) to authenticated;

-- Allow a member to switch their single active coach atomically from an inquiry or coach profile
create or replace function public.calothrix_switch_coach(p_coach_id uuid)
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

  -- Reopen any previously connected inquiry row for this member
  update public.calothrix_coaching_inquiries
  set status = 'open', updated_at = now()
  where user_id = auth.uid()
    and coach_id <> p_coach_id
    and status = 'connected';

  -- Replace active coach link
  delete from public.calothrix_links
  where client_id = auth.uid()
    and coach_id <> p_coach_id;

  insert into public.calothrix_links(client_id, coach_id)
  values (auth.uid(), p_coach_id)
  on conflict do nothing;

  -- Promote matching inquiry and copy inquiry history into calothrix_messages once
  select * into inq
  from public.calothrix_coaching_inquiries
  where user_id = auth.uid()
    and coach_id = p_coach_id
  limit 1;

  if found then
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
    set status = 'connected', updated_at = now()
    where id = inq.id;
  end if;
end;
$$;

revoke all on function public.calothrix_switch_coach(uuid) from public, anon;
grant execute on function public.calothrix_switch_coach(uuid) to authenticated;

notify pgrst, 'reload schema';
