-- Read-only. No user data or credentials.
select
  (select public from storage.buckets where id='avatars') as avatars_public,
  (select count(*) from storage.objects where bucket_id='avatars') as photo_count,
  (select array_agg(distinct cmd) from pg_policies where schemaname='storage'
    and tablename='objects' and 'authenticated'=any(roles)
    and concat(qual,with_check) like '%avatars%') as avatar_permissions,
  to_regprocedure('public.delete_my_account()') is not null as deletion_installed,
  has_function_privilege('authenticated',to_regprocedure('public.delete_my_account()'),'execute') as signed_in_can_delete,
  has_function_privilege('anon',to_regprocedure('public.delete_my_account()'),'execute') as anonymous_can_delete;
