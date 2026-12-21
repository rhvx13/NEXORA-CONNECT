-- Run against a Supabase test database after applying migrations.
-- These are schema-level assertions; full cross-user RLS tests must also use two authenticated users.
do $$
begin
  if to_regclass('public.workspaces') is null then raise exception 'workspaces table missing'; end if;
  if to_regclass('public.workspace_members') is null then raise exception 'workspace_members table missing'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='workspaces' and policyname='workspaces_member_read') then raise exception 'workspace member read policy missing'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='integrations' and policyname='integrations_workspace_select') then raise exception 'integration workspace isolation policy missing'; end if;
  if exists(select 1 from pg_policies where schemaname='public' and tablename='workspaces' and cmd='INSERT') then raise exception 'clients must create workspaces through create_workspace RPC only'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='provider_connections' and policyname='provider_connections_workspace_select') then raise exception 'provider connection workspace policy missing'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='permission_mappings' and policyname='permission_mappings_workspace_insert') then raise exception 'permission mapping insert must be workspace scoped'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='permission_mappings' and policyname='permission_mappings_workspace_update') then raise exception 'permission mapping update must be workspace scoped'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='permission_mappings' and policyname='permission_mappings_workspace_delete') then raise exception 'permission mapping delete must be workspace scoped'; end if;
  if exists(select 1 from pg_policies where schemaname='public' and tablename in ('integrations','integration_checks','integration_events','integration_alerts','permission_mappings','notification_deliveries','provider_connections') and policyname in ('Owners manage their integrations','Owners manage checks for their integrations','Owners manage events for their integrations','integration_alerts_select_own','Owners manage permission mappings for their integrations','notification_deliveries_owner_read','provider_connections_owner_read')) then raise exception 'legacy owner-only policy still exists on a workspace-scoped table'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='notification_preferences' and policyname='notification_preferences_owner_workspace_manage') then raise exception 'notification preferences must enforce workspace membership when workspace-bound'; end if;
  if has_table_privilege('authenticated','public.provider_credentials','select') then raise exception 'authenticated role must not read provider credentials'; end if;
  if has_table_privilege('anon','public.workspace_members','select') then raise exception 'anon must not read workspace membership'; end if;
end $$;
