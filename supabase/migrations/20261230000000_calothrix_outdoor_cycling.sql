-- Allow cycling outdoor activities and widen speed bounds for cycling sessions

alter table public.calothrix_outdoor_activities
  drop constraint if exists calothrix_outdoor_activities_activity_type_check;

alter table public.calothrix_outdoor_activities
  add constraint calothrix_outdoor_activities_activity_type_check
  check (activity_type in ('walking', 'jogging', 'running', 'cycling'));

alter table public.calothrix_outdoor_activities
  drop constraint if exists calothrix_outdoor_activities_avg_speed_kmh_check;

alter table public.calothrix_outdoor_activities
  add constraint calothrix_outdoor_activities_avg_speed_kmh_check
  check (avg_speed_kmh >= 0 and avg_speed_kmh <= 90);

alter table public.calothrix_outdoor_activities
  drop constraint if exists calothrix_outdoor_activities_max_speed_kmh_check;

alter table public.calothrix_outdoor_activities
  add constraint calothrix_outdoor_activities_max_speed_kmh_check
  check (max_speed_kmh is null or (max_speed_kmh >= 0 and max_speed_kmh <= 90));
