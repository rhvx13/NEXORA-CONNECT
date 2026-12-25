# NEXORA CONNECT — Production Readiness Plan

This document records the verified prototype scope and the work required before a real commercial launch. It is not a security certification or legal advice.

## Current verified capabilities

- GitHub Pages deployment run #133 completed successfully on 2026-12-14 for commit `65bbb67b5efbbd0794189074d76a56cf30144a23`. The deployment build passed JavaScript syntax validation, static application integrity checks, artifact upload, and the deploy job.
- PR #17 updated this readiness record and the README to point to deployment #132. Its validation workflow completed successfully before merge.
- PR #15 validation passed before merge. It adds static regression assertions for HTML output escaping, dynamic action identifiers, authenticated integration submission, and authentication-dialog keyboard behavior.
- Earlier PR #13 improved keyboard focus when the integration edit dialog opens; its static regression test checks opener-focus capture and initial field focus.
- Six public workspace tables have Row Level Security enabled.
- Owner-scoped policies exist for integrations, checks, events, permission mappings, alerts, and audit-log reads.
- The six workspace tables do not grant SELECT or INSERT to the anon role. Authenticated access is filtered by RLS; audit-log writes are performed by the database trigger.
- The monitor token verification function is executable by service_role only. The audit trigger function is not directly executable by anon or authenticated.
- Scheduled monitoring is active through pg_cron and reads its bearer token from Supabase Vault.
- The two Edge Functions are active. The manual check function verifies the signed-in user and integration ownership; the scheduled monitor uses its own token validation.
- Current monitoring sends HEAD requests to public HTTPS endpoints. It records status and latency; it does not validate response bodies or run full third-party workflows.

## Track A — Core product functionality

### Implemented in the current prototype
- Account registration, sign-in, sign-out, and password recovery.
- Account-scoped integration records with create, edit, delete, and manual check actions.
- Scheduled endpoint monitoring, consecutive-failure alerts, and recovery resolution.
- Events, audit history, permission-mapping metadata, and local JSON Schema sample validation.
- Dashboard refresh, mobile navigation, keyboard-accessible dialogs, and automated static integrity checks.

### Required before a public beta
- Complete the manual Android browser checklist in RELEASE_TEST_CHECKLIST.md.
- Test two separate accounts and confirm that neither can access the other's records.
- Test expired sessions, refresh-token rotation, recovery links, and network interruptions.
- Test monitor behavior against an endpoint the owner controls, including failure and recovery.
- Automated Playwright end-to-end tests now run in GitHub Actions for desktop Chromium, Firefox, WebKit, and mobile Chromium. All four projects passed on QA commit `99e07cf05649870005833cb05ff4b8a9b68dd6eb` in workflow run [#30](https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49644346427). These automated checks supplement, but do not replace, the remaining manual Android, account-isolation, accessibility, and operational tests.
- Define and enforce product limits server-side; UI-only limits are not access control.

## Track B — Security and operational verification

### Verified controls
- RLS is enabled on all six workspace tables.
- Current owner policies scope data to auth.uid() through the integration owner relationship.
- No anon SELECT/INSERT grants were found on the six workspace tables.
- Public frontend code uses a Supabase publishable key; no service-role or secret key is included.
- The scheduled monitor token is stored in Vault, not source code.
- Integration endpoint validation rejects non-public destinations and unsafe URL patterns.

### Findings still open
1. **Leaked-password protection:** Supabase reports this disabled. The current Free plan does not provide the setting; an authorized project owner must review plan availability before enabling it.
2. **pg_net in public:** Supabase reports the extension in the public schema. Do not move it casually: the active cron job currently calls net.http_post. Any migration must first verify extension relocation support, update the cron dependency safely, and test scheduled monitoring after the change.
3. **Browser token storage:** the static frontend persists an Auth session in browser localStorage. This is accessible to JavaScript and is not equivalent to an HttpOnly cookie. For a production app handling sensitive customer data, move auth/session handling behind a maintained server-side backend using Secure, HttpOnly, SameSite cookies. A restrictive meta Content Security Policy and strict-origin referrer policy have been added in the QA branch, but GitHub Pages meta policy cannot provide response-header protections such as `frame-ancestors`; configure reviewed response headers on a suitable hosting layer before production.
4. **Manual verification:** run account-isolation, keyboard, screen-reader, mobile, rate-limit, abuse, backup-restore, and incident-response tests. Static CI checks are not penetration tests.
5. **Data lifecycle:** document retention, deletion, backup retention, and user data export before onboarding external users.

### Informational performance findings
Unused indexes are not automatically unsafe. Review query plans and real workload evidence before removing or retaining them; do not drop indexes solely because an advisor says they have not yet been used.

## Track C — External providers and notifications

Server-side OAuth and email/Slack delivery workflows are present in the codebase, but live provider operation is not verified until authorized project-owner credentials are configured and end-to-end tests pass. The UI reports missing provider settings rather than claiming a connection is active.

Implemented in code:
- OAuth start and callback handlers for Slack, HubSpot, and Salesforce, with random state values stored as hashes and short expiry.
- Server-side token encryption using AES-GCM, token refresh handling, and owner-scoped disconnect operations.
- Account-scoped email/Slack notification preferences, test delivery, bounded retries, and persisted delivery-attempt history.
- Scheduled monitoring dispatches opened and resolved alerts to the notification worker.

Remaining before production:
- Register and configure each provider application, verify redirect URIs, validate callback behavior against provider sandboxes, and add PKCE where supported.
- Verify least-privilege scopes, token rotation/revocation behavior, rate limits, audit coverage, and failure recovery with real provider test workspaces.
- Configure a verified Resend sender and verify email delivery; connect Slack, verify bot scopes and channel membership, and test real alert/recovery delivery.
- Add a lease/claim-expiry recovery queue for reservations left without a final outcome, plus provider-aware reconciliation for ambiguous timeouts, before relying on notifications operationally.
- Custom webhook delivery is not implemented. Do not accept arbitrary destinations without SSRF protection, destination ownership checks, signed payloads, replay protection, and secret rotation.
- Never put OAuth client secrets or provider access tokens in GitHub Pages JavaScript; an authorized project owner must configure them as server-side Supabase secrets.

## Latest documentation and deployment verification

- PR #25 added `BILLING_SECURITY_TEST_PLAN.md` as a documentation-only test plan. The document defines expected results and evidence requirements; no billing security test has been executed because no billing backend or provider exists.
- GitHub Actions deployment run #140 completed successfully on 2026-12-14 for commit `cf586793abb7b03fcfe0f4ff23a81879e2e56585`. Build syntax checks, static application integrity checks, artifact upload, and Pages deployment all succeeded.
- Deployment run: https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49289009510

## Release decision

The current build is a working prototype with real account-scoped storage and endpoint monitoring, but it is **not yet production-ready for paying customers**. Release should remain gated on the manual verification and the open items above.


## Billing security design artifacts

- `docs/BILLING_DATA_MODEL_BLUEPRINT.md` is a proposed design only; it has not been applied as a database migration.
- `docs/BILLING_SECURITY_TEST_MATRIX.md` defines the original future sandbox checks. Every case remains **NOT RUN** because no sandbox payment backend/provider is connected.
- `docs/BILLING_SECURITY_TEST_PLAN.md` expands the future test coverage. It is a plan only; none of its cases have passing execution evidence.
- PR #23 merged the design blueprint. The corresponding GitHub Pages deployment run #49234903165 completed successfully. This confirms deployment of the documentation update only; it does not verify checkout, webhooks, database billing policies, or payment lifecycle behavior.


## Latest security regression review — 2026-12-14

PR #32 added static checks for the absence of `eval()`, `new Function()`, and `document.write()` in browser assets, plus assertions that database-backed generic table values and integration identifiers pass through the HTML escaping helper. The PR validation workflow passed. The change was merged as commit `0cc385f56ea84c98e8eadcfa30ce8ab9193ce480`, and GitHub Pages deployment run #49398288946 completed successfully:
https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49398288946

### Current project issue snapshot

The latest Supabase issue scan reported two security warnings:
- Leaked-password protection is disabled.
- `pg_net` is installed in the `public` schema. The active scheduled monitor depends on `pg_net`; do not relocate it until the cron dependency and extension support have been safely validated.

Three unused-index notices were informational only. Do not drop indexes without query-plan and workload evidence.

### Explicitly unresolved security boundaries

- Auth sessions remain in browser `localStorage`; they are accessible to JavaScript and are not protected by HttpOnly cookies. A proper change requires a trusted server-side session layer, not a cosmetic frontend patch.
- The monitor's DNS resolution validation followed by native `fetch` does not pin the connection to the validated IP. DNS rebinding/TOCTOU remains unresolved. Use a controlled outbound proxy or a transport with verified DNS pinning and correct TLS hostname validation before treating arbitrary user-supplied endpoints as production-safe.
- A Playwright browser E2E suite now runs in CI across desktop Chromium, Firefox, WebKit, and mobile Chromium. Independent penetration testing and a third-party security audit have not been completed.
- The new checks are static regression guards. A passing CI run confirms only that those source assertions passed; it does not certify the application as secure.

### Latest deployment

Commit `0cc385f56ea84c98e8eadcfa30ce8ab9193ce480` passed the build/static-integrity job and the GitHub Pages deployment job in run #49398288946. This confirms the deployment workflow completed, not manual testing of every route or authentication flow.

## OAuth provider security compatibility — reviewed 2026-12-15

The server-side authorization-code implementation uses confidential-client exchanges with server-held provider client secrets. In the QA branch, Salesforce now generates a PKCE S256 challenge, stores the verifier encrypted inside its short-lived one-time OAuth state record, consumes that exact state record atomically, and submits the verifier only to the Salesforce token endpoint. The verifier is packed into the existing text `state_hash` field to avoid an unreviewed database migration; a dedicated verifier column is preferable before production.

- **Salesforce:** PKCE is supported for the web-server authorization-code flow. Salesforce documents that PKCE is required when the External Client App or Connected App security policy requires it. The QA branch now implements S256 for this provider, but it still requires a real sandbox round-trip test before enabling a PKCE-required policy. Reference: https://developer.salesforce.com/docs/analytics/sdk/guide/sdk-access-token.html and https://developer.salesforce.com/docs/platform/secure-coding/guide/secure-coding-choose-secure-oauth-flow.html
- **Slack:** Slack supports optional PKCE, but enabling it in Slack app settings is a one-way change without contacting Slack Support. It also changes refresh-token lifecycle requirements. Do not enable it for the NEXORA Slack app until the application implements and tests the complete verifier lifecycle. Reference: https://docs.slack.dev/authentication/using-pkce/
- **HubSpot:** the PKCE guidance found in HubSpot's documentation is specifically for its remote MCP server. It is not evidence that the standard HubSpot app OAuth flow used here requires PKCE. The QA branch now uses HubSpot's date-versioned `/oauth/2026-03/token` endpoint for code exchange and refresh; v1 is deprecated ahead of its announced February 16, 2027 sunset. Do not apply MCP-specific PKCE requirements to this CRM app flow. References: https://developers.hubspot.com/changelog/v1-oauth-api-deprecation and https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server

Remaining OAuth prerequisites: complete Salesforce PKCE sandbox tests; verify Slack's provider-specific PKCE and refresh-token requirements before enabling it; verify the standard HubSpot OAuth app contract independently of its remote MCP docs; and migrate the Salesforce verifier from the packed state string into a dedicated encrypted column through a reviewed Supabase migration. Never put the verifier in browser storage or callback URLs.

## Notification delivery semantics

The notification worker now derives a stable UUID from the workspace, alert, channel, and event type, then attempts an insert against the existing delivery table primary key with conflict-ignore semantics **before** contacting the provider. The database insert is the atomic claim: only the worker that receives the inserted row proceeds to send; concurrent or repeated dispatches that lose the claim are suppressed. Test-notification clicks use fresh UUIDs so each deliberate test remains independent. The winning worker updates the reserved row with the final provider result and attempt count.

This is duplicate suppression / at-most-one worker claim per logical alert event, **not exactly-once delivery**. If a worker stops after claiming but before finalizing, the row can remain marked failed with a pending-outcome note; a later duplicate dispatch is suppressed rather than risking a duplicate message. Provider timeouts can still leave the true external outcome uncertain. The QA branch now has a scheduled reconciliation pass that flags reservations still in the initial zero-attempt state after 10 minutes for manual review. It deliberately does not resend them. A lease/claim-expiry queue and provider-aware reconciliation are still needed for automated recovery. Retry attempts within the winning worker remain bounded to three.


## Latest QA branch verification — 2026-12-15

On QA branch commit `bd8a537a1f26bed4caeb6c1f09670eb60db786fc`, all three GitHub Actions workflows completed successfully:
- Pull request validation: passed (run ID `49646587145`).
- Supabase Edge Function checks: passed (run ID `49646587060`).
- Cross-browser and mobile tests: passed (run ID `49646587052`), including desktop Chromium, mobile Chromium, Firefox, and WebKit Playwright projects.

These results verify the automated checks on this QA commit only. They do not replace manual Android/device testing, two-account isolation checks, real OAuth/email/Slack provider sandbox tests, independent penetration testing, or production monitoring/recovery exercises.

PR #43 remains open and unmerged. No GitHub Pages deployment or Supabase Edge Function deployment was performed as part of this QA verification.

## QA branch changes after GitHub account rename — 2026-12-15

- The browser Auth redirect in `supabase.js`, OAuth callback return URL, and OAuth/notification CORS allowlists now use `https://rhvx13.github.io/NEXORA-CONNECT/` / its origin.
- The authorized project owner must update Supabase Auth Site URL and redirect allowlist to the new GitHub Pages URL before deploying the browser change. This dashboard setting has not been changed here.
- HubSpot OAuth token exchange and refresh now use the date-versioned `/oauth/2026-03/token` endpoint.
- The notification worker still has no safe lease/recovery queue. Interrupted reservations and ambiguous provider timeouts require manual reconciliation; automatic resend is intentionally not claimed.
- Live Supabase read-only inspection on 2026-12-15 confirmed the project is ACTIVE_HEALTHY. Deployed functions remain `provider-oauth` v2, `notification-dispatch` v1, and `monitor-integrations` v9. QA-branch function changes have not been deployed.
- Supabase security issues remain: leaked-password protection is disabled and `pg_net` is installed in the public schema. Do not move `pg_net` without validating the active cron dependency.
- DNS rebinding/TOCTOU remains unresolved: the monitor validates DNS answers, but native `fetch` can resolve the hostname again when opening the connection. A pinned-IP TLS transport or controlled egress proxy is still required.
