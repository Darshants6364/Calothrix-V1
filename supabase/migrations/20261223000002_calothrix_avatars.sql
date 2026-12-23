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
    join public.calothrix_state s
      on s.user_id = (
        case
          when l.client_id = auth.uid() then l.coach_id
          when l.coach_id = auth.uid() then l.client_id
          else null
        end
      )
      and s.section = 'client'
    where auth.uid() in (l.client_id, l.coach_id)
      and s.user_id::text = (storage.foldername(object_name))[1]
      and nullif(s.payload->'userProfile'->>'avatarUrl', '') = 'calothrix-media:' || object_name
  );
$$;

revoke all on function public.calothrix_can_read_peer_avatar(text) from public, anon;
grant execute on function public.calothrix_can_read_peer_avatar(text) to authenticated;

drop policy if exists calothrix_peer_avatar_read on storage.objects;
create policy calothrix_peer_avatar_read
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'calothrix-private'
    and public.calothrix_can_read_peer_avatar(name)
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
    nullif(s.payload->'userProfile'->>'avatarUrl', ''),
    nullif(ts.payload->'userProfile'->>'avatarUrl', '')
  from public.calothrix_links l
  join public.calothrix_accounts c on c.user_id = l.client_id
  join public.calothrix_accounts t on t.user_id = l.coach_id
  left join public.calothrix_state s on s.user_id = l.client_id and s.section = 'client'
  left join public.calothrix_state ts on ts.user_id = l.coach_id and ts.section = 'client'
  where auth.uid() in (l.client_id, l.coach_id);
$$;

revoke all on function public.calothrix_network() from public, anon;
grant execute on function public.calothrix_network() to authenticated;
