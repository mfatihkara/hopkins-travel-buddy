begin;
alter table public.profiles
  add column if not exists avatar_path text,
  add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Travel Buddy avatar reads" on storage.objects;
create policy "Travel Buddy avatar reads" on storage.objects for select to authenticated
using (bucket_id = 'avatars' and (
  (storage.foldername(name))[1] = auth.uid()::text or exists (
    select 1 from public.profiles p
    where p.id::text = (storage.foldername(name))[1]
      and p.school = split_part(auth.jwt()->>'email', '@', 2)
  )
));
drop policy if exists "Authenticated users read profile photos" on storage.objects;
drop policy if exists "Travel Buddy add avatar" on storage.objects;
create policy "Travel Buddy add avatar" on storage.objects for insert to authenticated
with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Travel Buddy remove avatar" on storage.objects;
create policy "Travel Buddy remove avatar" on storage.objects for delete to authenticated
using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  delete from auth.users where id = auth.uid();
  if not found then raise exception 'Account unavailable'; end if;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
commit;
