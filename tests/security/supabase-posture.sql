-- Read-only security posture audit for the live NEXORA Supabase project.
-- Run in the Supabase SQL Editor. This query does not modify database objects or data.

with public_tables as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
),
sensitive_tables as (
  select
    relname,
    has_table_privilege('anon', oid, 'SELECT') as anon_select,
    has_table_privilege('authenticated', oid, 'SELECT') as authenticated_select,
    has_table_privilege('anon', oid, 'INSERT') as anon_insert,
    has_table_privilege('authenticated', oid, 'INSERT') as authenticated_insert,
    has_table_privilege('anon', oid, 'UPDATE') as anon_update,
    has_table_privilege('authenticated', oid, 'UPDATE') as authenticated_update,
    has_table_privilege('anon', oid, 'DELETE') as anon_delete,
    has_table_privilege('authenticated', oid, 'DELETE') as authenticated_delete
  from public_tables
  where relname in ('provider_credentials', 'provider_oauth_states')
),
public_definer_functions as (
  select
    p.oid,
    p.proname,
    p.proconfig,
    has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
)
select
  'public_table_rls' as check_name,
  relname as object_name,
  case when relrowsecurity then 'PASS' else 'FAIL' end as status,
  'RLS enabled=' || relrowsecurity as detail
from public_tables

union all

select
  'server_only_table_privileges',
  relname,
  case
    when not (anon_select or authenticated_select
      or anon_insert or authenticated_insert
      or anon_update or authenticated_update
      or anon_delete or authenticated_delete)
    then 'PASS' else 'FAIL'
  end,
  'anon privileges S/I/U/D=' || anon_select || '/' || anon_insert || '/' || anon_update || '/' || anon_delete
  || '; authenticated=' || authenticated_select || '/' || authenticated_insert || '/' || authenticated_update || '/' || authenticated_delete
from sensitive_tables

union all

select
  'security_definer_client_execute',
  proname,
  case
    when not anon_execute and not authenticated_execute then 'PASS'
    -- Reviewed allowlist: the multi-workspace migration adds three SECURITY DEFINER
    -- functions that RLS policies and the create-workspace RPC need for the
    -- authenticated role. They pass only when anon is denied and search_path is pinned.
    when not anon_execute
      and proname in ('create_workspace', 'is_workspace_member', 'has_workspace_role')
      and position('search_path=' in coalesce(array_to_string(proconfig, ','), '')) > 0
    then 'PASS'
    else 'FAIL'
  end,
  'anon execute=' || anon_execute
  || '; authenticated execute=' || authenticated_execute
  || '; function settings=' || coalesce(array_to_string(proconfig, ','), '(none)')
from public_definer_functions

order by check_name, object_name;
