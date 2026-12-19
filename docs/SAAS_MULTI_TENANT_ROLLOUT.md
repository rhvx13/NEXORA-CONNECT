# Multi-tenant SaaS rollout (no billing)

## Included in this change
- Workspace and membership tables with owner/admin/member/viewer roles.
- Personal workspace backfill for existing Supabase users.
- Workspace IDs on integrations, provider connections, and notification records.
- RLS policies for workspace reads and role-gated integration writes.
- OAuth credentials and OAuth state remain inaccessible to browser roles.

## Required deployment steps
1. Review and apply the new migration to the Supabase project before deploying the matching client.
2. Verify every existing auth user has exactly one personal workspace and membership.
3. Add a secure server-side invitation flow before inviting staff. Never let a client assign itself owner/admin.
4. Configure OAuth apps for Slack, HubSpot and Salesforce and store client IDs/secrets only as Supabase Edge Function secrets.
5. Configure an email provider and its API key as Edge Function secrets. Email delivery cannot work until a provider is configured.
6. Deploy and test the provider-oauth, monitor-integrations and notification-dispatch Edge Functions.
7. Test cross-workspace access with two unrelated test accounts before production.

## Important limitations
This migration is a backend foundation, not a claim that the complete SaaS launch is finished. The current browser client still needs workspace selection/context and member-management screens. Existing provider OAuth and notification functions still need workspace-aware authorization and real provider credentials. Do not enable production onboarding until those steps and the RLS isolation tests pass.

## Environment secrets
Use Supabase Edge Function secrets for provider credentials and encryption keys. Never commit them or place service-role keys in browser code. Use the provider callback URL returned by the provider-oauth status action when registering OAuth redirect URIs.
