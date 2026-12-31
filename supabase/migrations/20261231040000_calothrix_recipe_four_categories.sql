-- Align public coach recipe categories with user meal slots:
-- breakfast, lunch, dinner, snack (replacing legacy 'lunch-dinner').

do $$
declare
  c_name text;
begin
  for c_name in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'calothrix_public_recipes'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%category%'
  loop
    execute format('alter table public.calothrix_public_recipes drop constraint if exists %I', c_name);
  end loop;
end
$$;

update public.calothrix_public_recipes
set category = case
  when lower(coalesce(name, '') || ' ' || coalesce(coach_note, '')) ~ '(dinner|supper)' then 'dinner'
  else 'lunch'
end
where category = 'lunch-dinner';

alter table public.calothrix_public_recipes
  add constraint calothrix_public_recipes_category_check
  check (category in ('breakfast', 'lunch', 'dinner', 'snack'));
