create policy calothrix_assigned_media_read on storage.objects for select to authenticated using (
  bucket_id = 'calothrix-private' and exists (
    select 1 from public.calothrix_assignments a
    where a.client_id=(select auth.uid()) and a.coach_id::text=(storage.foldername(name))[1]
      and jsonb_path_exists(a.payload, '$.recipes[*].imageUrl ? (@ == $path)', jsonb_build_object('path', 'calothrix-media:' || name))
  )
);
create or replace function public.calothrix_network() returns table(client_id uuid,coach_id uuid,client_name text,coach_name text,tracking jsonb) language sql stable security definer set search_path='' as $$
 select l.client_id,l.coach_id,c.display_name,t.display_name,
 case when l.coach_id=auth.uid() and s.payload->'userProfile'->>'profileVisibility'='Trainer only' then
  (case when s.payload->'userProfile'->>'shareNutritionWithTrainer'='true' then jsonb_build_object('goals', s.payload->'goals', 'mealsByDate',s.payload->'mealsByDate','waterDays',s.payload->'waterDays','weightEntries',coalesce((select jsonb_agg(entry - 'photoDataUrl' - 'photoUrl' - 'imageUrl') from jsonb_array_elements(case when jsonb_typeof(s.payload->'weightEntries')='array' then s.payload->'weightEntries' else '[]'::jsonb end) as e(entry)),'[]'::jsonb)) else '{}'::jsonb end)
  || (case when s.payload->'userProfile'->>'shareWorkoutActivity'='true' then jsonb_build_object('completedWorkoutsByDate',s.payload->'completedWorkoutsByDate','workoutPlan',s.payload->'workoutPlan','trackedExercises',s.payload->'trackedExercises') else '{}'::jsonb end)
 else null end
 from public.calothrix_links l join public.calothrix_accounts c on c.user_id=l.client_id join public.calothrix_accounts t on t.user_id=l.coach_id left join public.calothrix_state s on s.user_id=l.client_id and s.section='client' where auth.uid() in (l.client_id,l.coach_id);
$$;
