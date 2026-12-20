-- NEXORA CONNECT: make every RLS policy on workspace-scoped tables workspace-scoped.
--
-- Confirmed in the live project on 2026-12-20:
--   * Row Level Security is ENABLED on workspaces, integrations, integration_checks,
--     integration_events and integration_alerts.
--   * Workspace-member policies exist for every read path, and for integration writes.
--   * Four older owner-only policies were still present. They match on owner_id alone,
--     so a user who is no longer a member of a workspace could still read or change
--     rows in that workspace. They also bypass workspace role checks (viewer, member,
--     admin, owner).
--
-- This migration drops only those legacy owner-only policies. All remaining policies
-- use is_workspace_member() or has_workspace_role(), which read workspace_members for
-- the signed-in user (auth.uid()). Writes to checks, events and alerts are performed
-- by server-side workers with the service role, so those tables need SELECT policies
-- for signed-in members only.
--
-- Not applied automatically. Review in a test branch, then apply to production.

begin;

-- integrations: workspace select/insert/update/delete policies already exist
-- (integrations_workspace_select, integrations_workspace_insert,
-- integrations_workspace_update, integrations_workspace_delete).
drop policy if exists "Owners manage their integrations" on public.integrations;

-- integration_checks: read through the parent integration's workspace membership
-- (integration_checks_workspace_select).
drop policy if exists "Owners manage checks for their integrations" on public.integration_checks;

-- integration_events: read through the parent integration's workspace membership
-- (integration_events_workspace_select).
drop policy if exists "Owners manage events for their integrations" on public.integration_events;

-- integration_alerts: read through the parent integration's workspace membership
-- (integration_alerts_workspace_select).
drop policy if exists integration_alerts_select_own on public.integration_alerts;

commit;
