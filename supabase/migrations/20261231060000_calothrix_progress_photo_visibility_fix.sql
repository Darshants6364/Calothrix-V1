-- Match UI default ('Trainer only') when profileVisibility is unset/empty,
-- and accept legacy photoUrl/imageUrl keys alongside photoDataUrl for progress photos.

create or replace function public.calothrix_can_read_peer_progress_photo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.calothrix_links l
    join public.calothrix_accounts t
      on t.user_id = l.coach_id
     and t.trainer_status = 'approved'
    join public.calothrix_user_roles cr
      on cr.user_id = l.coach_id
     and cr.role = 'coach'
    join public.calothrix_state s
      on s.user_id = l.client_id
     and s.section = 'client'
    where l.coach_id = auth.uid()
      and s.user_id::text = (storage.foldername(object_name))[1]
      and coalesce(nullif(s.payload->'userProfile'->>'profileVisibility', ''), 'Trainer only') = 'Trainer only'
      and coalesce(s.payload->'userProfile'->>'shareProgressPhotosWithTrainer', 'false') = 'true'
      and jsonb_typeof(s.payload->'weightEntries') = 'array'
      and exists (
        select 1
        from jsonb_array_elements(s.payload->'weightEntries') as e(entry)
        where coalesce(entry->>'hasPhoto', 'false') = 'true'
          and btrim(coalesce(
            nullif(entry->>'photoDataUrl', ''),
            nullif(entry->>'photoUrl', ''),
            nullif(entry->>'imageUrl', ''),
            ''
          )) = 'calothrix-media:' || object_name
      )
  );
$$;

drop policy if exists calothrix_peer_progress_photo_read on storage.objects;
create policy calothrix_peer_progress_photo_read
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'calothrix-private'
    and public.calothrix_can_read_peer_progress_photo(name)
  );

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
        and coalesce(nullif(s.payload->'userProfile'->>'profileVisibility', ''), 'Trainer only') = 'Trainer only'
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
        ) || jsonb_build_object(
          'shareProgressPhotosWithTrainer',
          coalesce(s.payload->'userProfile'->>'shareProgressPhotosWithTrainer', 'false') = 'true'
        ) || (
          case
            when coalesce(s.payload->'userProfile'->>'shareProgressPhotosWithTrainer', 'false') = 'true'
            then jsonb_build_object(
              'progressPhotos', coalesce(
                (
                  select jsonb_agg(
                    jsonb_build_object(
                      'id', entry->>'id',
                      'dateISO', entry->>'dateISO',
                      'dateLabel', entry->>'dateLabel',
                      'shortDate', entry->>'shortDate',
                      'weight', entry->'weight',
                      'imageUrl', btrim(coalesce(
                        nullif(entry->>'photoDataUrl', ''),
                        nullif(entry->>'photoUrl', ''),
                        nullif(entry->>'imageUrl', '')
                      ))
                    )
                    order by entry->>'dateISO' asc
                  )
                  from jsonb_array_elements(
                    case
                      when jsonb_typeof(s.payload->'weightEntries') = 'array'
                      then s.payload->'weightEntries'
                      else '[]'::jsonb
                    end
                  ) as e(entry)
                  where coalesce(entry->>'hasPhoto', 'false') = 'true'
                    and nullif(btrim(coalesce(
                      nullif(entry->>'photoDataUrl', ''),
                      nullif(entry->>'photoUrl', ''),
                      nullif(entry->>'imageUrl', ''),
                      ''
                    )), '') is not null
                ),
                '[]'::jsonb
              )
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

revoke all on function public.calothrix_can_read_peer_progress_photo(text), public.calothrix_network() from public, anon;
grant execute on function public.calothrix_can_read_peer_progress_photo(text), public.calothrix_network() to authenticated;

notify pgrst, 'reload schema';
