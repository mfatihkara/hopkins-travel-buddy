begin;
-- Keep the login email intact. Both join RPCs compare stored school values.
create or replace function public.normalize_hopkins_school()
returns trigger language plpgsql set search_path = '' as $$
begin
  if lower(new.school) in ('jh.edu', 'jhu.edu') then
    new.school := 'jhu.edu';
  end if;
  return new;
end;
$$;

drop trigger if exists normalize_hopkins_school on public.profiles;
create trigger normalize_hopkins_school before insert or update of school on public.profiles
for each row execute function public.normalize_hopkins_school();
drop trigger if exists normalize_hopkins_school on public.trips;
create trigger normalize_hopkins_school before insert or update of school on public.trips
for each row execute function public.normalize_hopkins_school();

update public.profiles set school = 'jhu.edu'
where lower(school) in ('jh.edu','jhu.edu') and school <> 'jhu.edu';
update public.trips set school = 'jhu.edu'
where lower(school) in ('jh.edu','jhu.edu') and school <> 'jhu.edu';

drop policy if exists "Travel Buddy avatar reads" on storage.objects;
create policy "Travel Buddy avatar reads" on storage.objects for select to authenticated
using (bucket_id = 'avatars' and (
  (storage.foldername(name))[1] = auth.uid()::text or exists (
    select 1 from public.profiles p
    where p.id::text = (storage.foldername(name))[1]
      and p.school = case lower(split_part(auth.jwt()->>'email','@',2))
        when 'jh.edu' then 'jhu.edu'
        else lower(split_part(auth.jwt()->>'email','@',2)) end
  )
));
commit;
