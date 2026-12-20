-- Run with a Supabase test database after applying migrations.
-- These assertions are deliberately schema-level; end-to-end RLS tests must also use two authenticated users.
do $$
begin
  if to_regclass('public.workspaces') is null then raise exception 'workspaces table missing'; end if;
  if to_regclass('public.workspace_members') is null then raise exception 'workspace_members table missing'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='workspaces' and policyname='workspaces_member_read') then raise exception 'workspace member read policy missing'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='integrations' and policyname='integrations_workspace_select') then raise exception 'integration workspace isolation policy missing'; end if;
  if exists(select 1 from pg_policies where schemaname='public' and tablename='workspaces' and cmd='INSERT') then raise exception 'clients must create workspaces through create_workspace RPC only'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='provider_connections' and policyname='provider_connections_workspace_select') then raise exception 'provider connection workspace policy missing'; end if;
  if has_table_privilege('authenticated','public.provider_credentials','select') then raise exception 'authenticated role must not read provider credentials'; end if;
  if has_table_privilege('anon','public.workspace_members','select') then raise exception 'anon must not read workspace membership'; end if;
end $$;
