-- Harden workspace isolation for NEXORA CONNECT.
-- Applied to live project eedjvenirllpcwaasbjn on 2026-12-21 and verified
-- by querying pg_policies and Supabase security advisors.

begin;

drop policy if exists "Owners manage their integrations" on public.integrations;
drop policy if exists "Owners manage checks for their integrations" on public.integration_checks;
drop policy if exists "Owners manage events for their integrations" on public.integration_events;
drop policy if exists integration_alerts_select_own on public.integration_alerts;
drop policy if exists "Owners manage permission mappings for their integrations" on public.permission_mappings;
drop policy if exists notification_deliveries_owner_read on public.notification_deliveries;
drop policy if exists provider_connections_owner_read on public.provider_connections;

drop policy if exists permission_mappings_workspace_insert on public.permission_mappings;
drop policy if exists permission_mappings_workspace_update on public.permission_mappings;
drop policy if exists permission_mappings_workspace_delete on public.permission_mappings;

create policy permission_mappings_workspace_insert
on public.permission_mappings for insert to authenticated
with check (
  exists (
    select 1 from public.integrations i
    where i.id = permission_mappings.integration_id
      and public.has_workspace_role(i.workspace_id, array['owner','admin','member'])
  )
);

create policy permission_mappings_workspace_update
on public.permission_mappings for update to authenticated
using (
  exists (
    select 1 from public.integrations i
    where i.id = permission_mappings.integration_id
      and public.has_workspace_role(i.workspace_id, array['owner','admin','member'])
  )
)
with check (
  exists (
    select 1 from public.integrations i
    where i.id = permission_mappings.integration_id
      and public.has_workspace_role(i.workspace_id, array['owner','admin','member'])
  )
);

create policy permission_mappings_workspace_delete
on public.permission_mappings for delete to authenticated
using (
  exists (
    select 1 from public.integrations i
    where i.id = permission_mappings.integration_id
      and public.has_workspace_role(i.workspace_id, array['owner','admin'])
  )
);

drop policy if exists notification_preferences_owner_manage on public.notification_preferences;
drop policy if exists notification_preferences_owner_workspace_manage on public.notification_preferences;
create policy notification_preferences_owner_workspace_manage
on public.notification_preferences for all to authenticated
using (
  owner_id = (select auth.uid())
  and (workspace_id is null or public.is_workspace_member(workspace_id))
)
with check (
  owner_id = (select auth.uid())
  and (workspace_id is null or public.is_workspace_member(workspace_id))
);

commit;
