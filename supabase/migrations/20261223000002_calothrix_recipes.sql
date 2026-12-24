alter table public.calothrix_assignments drop constraint calothrix_assignments_kind_check;
alter table public.calothrix_assignments add constraint calothrix_assignments_kind_check check(kind in ('nutrition','workout','recipes'));
