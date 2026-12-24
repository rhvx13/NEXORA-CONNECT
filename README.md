# VORZALUNE CONNECT

VORZALUNE CONNECT is an early-stage integration reliability workspace.

## Current implementation

- Responsive English-language dashboard.
- Supabase Auth sign-up, sign-in, session refresh, and sign-out.
- Authenticated users can create and delete their own integration records in the Supabase database.
- Users can manually add permission mappings with principal type, resource scope, data classification, risk level, expiry, review notes, and approval status.
- A local Schema Lab validates pasted JSON samples against a documented subset of JSON Schema keywords in the browser; sample data is not uploaded or persisted.
- The dashboard reads the signed-in user's integrations and recent events through the Supabase Data API.
- Integrations, Events, Permissions, and Audit Log sections load account-scoped records.
- Database triggers create audit records when an integration is created, updated, or deleted.
- RLS policies restrict workspace records to their authenticated owner.
- Demo mode remains available when signed out; demo content is not presented as real monitoring data.

## Current limitations

- No external provider APIs or OAuth connections are configured; each provider requires its own credentials and authorization setup.
- JSON Schema validation currently runs against pasted samples in the browser. It is not yet wired to live API response bodies and does not implement the full JSON Schema specification.
- No outbound email, Slack, or webhook notification provider is configured; alerts remain in-app.
- Automated HEAD-based health checks, latency measurements, scheduled checks, and in-app alerts are implemented. They only test public HTTPS endpoints without credentials and do not inspect response bodies.
- Permission governance metadata is manually entered. VORZALUNE does not discover or enforce permissions at external providers.
- Audit records currently cover integration lifecycle changes only.
- Reliability metrics are calculated from recorded check history; they remain unmeasured until real checks have run.
- Email confirmation behavior depends on Supabase Auth settings. Configure the GitHub Pages URL as the Supabase Site URL and add it to the allowed redirect URLs.
- Leaked-password protection is currently disabled in the Supabase Auth configuration.

## Security

- The frontend uses only the Supabase publishable key. Never add service-role keys, secret keys, provider API keys, or passwords to this repository.
- RLS is enabled on all six application tables. Anonymous table access is revoked.
- Authenticated access is limited by owner-scoped policies.
- Audit rows are written by a database trigger; ordinary authenticated clients have no direct insert permission on the audit table.
- Do not use real customer or business data until the full authentication, authorization, and provider-integration flows have been tested.

## Database migrations

Applied SQL migrations are tracked under `supabase/migrations/`. The current migration records integration lifecycle audit events and adds indexes for common workspace lookups.

## Hosting

Static site deployed with GitHub Pages through GitHub Actions.

Current project URL: https://rhvx13.github.io/NEXORA-CONNECT/

## External integrations, notifications, and SaaS readiness

- The External Connections page lists Slack, HubSpot, and Salesforce setup requirements. Server-side OAuth handlers and encrypted token storage are implemented in the QA branch, but the updated functions are not deployed and no live provider credentials or sandbox round trips have been verified.
- Notification preferences and delivery history are stored in owner-scoped Supabase tables; launch checklist acknowledgements remain local to the current browser. In-app alerts are available. Resend email and Slack delivery handlers exist in the QA branch, but no live provider configuration or delivery has been verified; custom webhooks are disabled.
- The Plans & Billing page now provides a plan comparison, device-local plan preview, subscription status, payment configuration status, and an honest empty invoice history. The preview is not a subscription; no checkout, payment collection, recurring billing, or trial activation is implemented.
- The Security & Launch checklist is a manual readiness tracker, not an automated penetration test or certification.

## Monitoring verification

Operational verification performed on 2026-12-13:

- The `nexora-monitor-integrations-minute` pg_cron job was active with a one-minute schedule.
- Recent scheduled HTTP requests to the `monitor-integrations` Edge Function returned HTTP 200.
- The scheduled worker recorded successful endpoint checks for the public test endpoint `https://httpbin.org/status/200` (HTTP 200; recorded latency 332 ms on the latest completed check at verification time).
- Subsequent runs correctly skipped the same integration while its five-minute check interval had not elapsed. Worker responses reported zero failed items.
- This verifies the scheduler-to-function path and a successful public-endpoint check at the time recorded. It does not establish long-term uptime, alert-delivery reliability, or production readiness.

## Alert lifecycle verification

An isolated temporary test integration was used on 2026-12-13 and then removed:

- Two consecutive failed checks against a public test endpoint returning HTTP 503 opened one critical in-app alert.
- Switching the temporary test endpoint to HTTP 200 caused the next successful scheduled-worker invocation to resolve that alert.
- The worker returned HTTP 200 with `alerts_opened: 1` for the failure phase and `alerts_resolved: 1` for the recovery phase; both invocations reported zero worker failures.
- The temporary integration, its checks, alert, and events were deleted after verification. The normal public monitor test integration was not modified.

This verifies the in-app alert open/recovery lifecycle in an isolated test. It does not verify delivery to email, Slack, or other external channels.

## Security permission review

Read-only database review performed on 2026-12-13:

- RLS is enabled on all six application tables: integrations, integration_checks, integration_events, integration_alerts, permission_mappings, and audit_logs.
- Each authenticated read/write policy reviewed is scoped to the signed-in owner's records or to records belonging to that owner's integrations.
- No table grants to the `anon` role were found on the six application tables.
- The internal `verify_nexora_monitor_token(text)` SECURITY DEFINER function is executable by `service_role` only; checks confirmed that `anon` and `authenticated` cannot execute it.
- The database review did not change policies or grants.

Remaining known security work: Supabase reports leaked-password protection disabled on the current Free project. The `pg_net` extension-in-public warning also remains under review because the scheduled monitor depends on pg_net. This is a configuration review, not a penetration test or independent security audit.

## Deployment verification

GitHub Actions deployment run #133 completed successfully on 2026-12-14 for commit `65bbb67b5efbbd0794189074d76a56cf30144a23`, after the deployment documentation update was merged. The deployment build passed JavaScript syntax validation and all static application integrity checks before publishing.

- Deployment run: https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49192859602
- PR #16: https://github.com/rhvx13/NEXORA-CONNECT/pull/16 (deployment/readiness documentation update)
- The build completed syntax validation, static integrity checks, artifact upload, and the deploy job successfully.
- This confirms the configured GitHub Actions deployment completed. It does not replace manual browser testing of the published site or certify every user flow.

## Frontend implementation review

A read-only source review was performed on 2026-12-14:

- The GitHub Pages frontend uses the Supabase public publishable key; no service-role key was found in the reviewed browser configuration.
- The reviewed workspace rendering paths escape user-controlled values before inserting them into HTML, and the JSON Schema Lab validates pasted samples locally in the browser.
- Notification switches save account-scoped preferences. Resend email and Slack delivery handlers are present in the QA branch but require project-owner server secrets, deployment, and sandbox verification. Custom webhooks are disabled.
- Provider OAuth handlers for Slack, HubSpot, and Salesforce are implemented in the QA branch but are not deployed or live-verified. Billing remains a non-transactional preview with no checkout.
- The deployment workflow checks JavaScript syntax with `node --check` before publishing.

This was a focused source review, not a complete code audit, browser-based end-to-end test, or penetration test. Manual testing on the published site and broader abuse/load testing remain necessary.

## Latest deployment verification

GitHub Actions deployment run #140 completed successfully on 2026-12-14 for commit `cf586793abb7b03fcfe0f4ff23a81879e2e56585`. The build passed JavaScript syntax validation, static application integrity checks, artifact upload, and the GitHub Pages deploy job.

- Deployment run: https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49289009510
- PR #25 added `docs/BILLING_SECURITY_TEST_PLAN.md`; it is a test plan only. Its cases have not been executed because no billing backend or payment provider is connected.

## Documentation

- [User guide](docs/USER_GUIDE.md) — account access, integration setup, monitoring, and current feature limitations.
- [Release test checklist](docs/RELEASE_TEST_CHECKLIST.md) — manual checks to complete before a wider beta.
- [Production readiness plan](docs/PRODUCTION_READINESS.md) — verified scope, open findings, and launch gates.


## Billing center scope

- The billing screen is a non-transactional prototype: Free is the current workspace tier; Pro and Team remain planned tiers with pricing not yet configured.
- Plan previews are stored only in the current browser. They do not change account entitlements, create a subscription, start a trial, or charge money.
- Invoice history is empty until verified payment records exist; the interface never invents invoices or receipts.
- No payment card, bank, or billing credential fields are present. Checkout and payment collection remain disabled.
- The live-payment implementation is intentionally gated on an authorized adult/business owner establishing the merchant account, legal/tax/refund terms, and provider credentials, followed by a server-side integration and sandbox verification.


## Billing security design and verification plan

- [Billing data model blueprint](docs/BILLING_DATA_MODEL_BLUEPRINT.md) describes a proposed schema and trusted-server architecture; it is design-only and has not been applied to the database.
- [Billing security test matrix](docs/BILLING_SECURITY_TEST_MATRIX.md) lists the original future sandbox checks. All cases are explicitly marked NOT RUN until a sandbox payment backend exists.
- [Billing security test plan](docs/BILLING_SECURITY_TEST_PLAN.md) adds detailed workspace-isolation, checkout, webhook, subscription-lifecycle, privacy, and operational test cases. These are planned tests, not passing test evidence.
- PR #23 merged the billing data-model blueprint. Deployment run #49234903165 completed successfully for the merged update: https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49234903165


## Latest security regression review — 2026-12-14

- PR #32 added static regression checks for browser use of `eval()`, `new Function()`, and `document.write()`, and assertions that database-backed table values and integration identifiers are escaped before HTML insertion.
- PR #32 validation passed and the change was merged as commit `0cc385f56ea84c98e8eadcfa30ce8ab9193ce480`.
- GitHub Pages deployment run #49398288946 completed successfully for that commit: https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49398288946
- These are static source checks only. They do not prove that all runtime injection paths are safe and do not replace browser E2E tests or an independent security assessment.
- The browser still stores the Supabase Auth session in `localStorage`. This is an acknowledged XSS exposure; changing to HttpOnly cookies requires a server-side session architecture and is not solved by static-site JavaScript alone.
- A restrictive meta Content Security Policy and strict-origin referrer policy were added to the QA branch. The policy limits scripts to same-origin, allows only the configured Supabase project for browser connections, and blocks plugins/objects. GitHub Pages does not provide configurable response headers here, so this does not replace a server-side CSP header or `frame-ancestors` protection.
- Current Supabase project issues include leaked-password protection disabled and `pg_net` installed in `public`. The `pg_net` warning must not be "fixed" by moving the extension without first validating the active scheduled-monitor dependency.
- The scheduled monitor's DNS validation/fetch sequence still has a DNS-rebinding/TOCTOU limitation. A reliable fix requires an outbound proxy or an HTTP transport that pins the resolved address while preserving TLS hostname verification; ordinary hostname validation followed by native `fetch` is not sufficient.


## External provider connections and outbound notifications

- The server-side OAuth lifecycle is implemented for Slack, HubSpot, and Salesforce. OAuth credentials are not stored in browser code; provider tokens are encrypted server-side and separated from user-readable connection metadata.
- Workspace notification preferences and delivery history are stored in owner-scoped tables with RLS.
- The monitor invokes a server-side dispatcher when alerts open or resolve. The dispatcher supports Resend email and Slack channel messages, with up to three attempts and delivery records.
- These channels remain inactive until an authorized project owner registers the provider apps and configures the required Edge Function secrets. See [External Connections and Notifications](docs/EXTERNAL_CONNECTIONS_NOTIFICATIONS.md).
- Custom webhook delivery is deliberately disabled until signed requests, URL validation, and abuse controls are implemented.
- Playwright browser tests cover desktop Chromium, Firefox, WebKit, and mobile Chromium emulation. They do not replace physical-device tests or authenticated provider sandbox tests.


## QA security and regression update — 2026-12-15

- The current QA branch includes the renamed GitHub Pages origin in browser auth redirects, OAuth return handling, and OAuth/notification CORS allowlists. Supabase Auth Site URL and allowed redirect URLs still need to be changed by the authorized project owner before deployment.
- Salesforce OAuth uses PKCE S256 in the QA branch with an encrypted one-time verifier; a real sandbox round-trip is still required. HubSpot token exchange/refresh uses its date-versioned OAuth endpoint. Slack PKCE is not enabled.
- Stale notification reservations are flagged for manual review after 10 minutes; ambiguous deliveries are not automatically resent.
- Static CSP and referrer policy are now present in the QA branch. Browser sessions still use localStorage, and DNS rebinding/TOCTOU remains a monitoring launch blocker.
- On commit `601ca76df8718593c0c0433d3b85d884f86b9a9a`, GitHub Actions passed PR validation, Edge Function type checks, and Playwright desktop Chromium, Firefox, WebKit, and mobile Chromium. Later CSP/test/documentation changes are being revalidated separately.
- PR #43 remains open and unmerged. No QA Edge Functions have been deployed. Billing/payment work remains deferred.

## Security and hardening review — 2026-12-20

### Supabase browser key

- The browser uses the project publishable key (`sb_publishable_...`) directly. The old `window.fetch` key-swap patch and the legacy anon JWT were removed; signup, sign-in, token refresh, workspace list and integrations list all work with the publishable key alone.
- The publishable key is public by design. Never add a `sb_secret_...` key, a service-role key, or provider secrets to this repository. Static checks in `tests/security/client-secrets.mjs` and `scripts/smoke-check.mjs` reject such markers.

### Row Level Security (verified live on 2026-12-20)

- RLS is enabled on `workspaces`, `integrations`, `integration_checks`, `integration_events`, `integration_alerts` (and the other application tables).
- Workspace policies use `is_workspace_member()` / `has_workspace_role()` for the signed-in user.
- Four legacy owner-only policies were too broad: they matched `owner_id` without checking workspace membership. `supabase/migrations/20261220000200_workspace_scoped_rls_policies.sql` drops them so every policy on these five tables is workspace-scoped. **That migration is not applied yet** — apply it after review.
- `workspaces` intentionally has no client `INSERT` policy; workspaces are created through the `create_workspace` RPC.
- Writes to `integration_checks`, `integration_events` and `integration_alerts` are done by server-side workers with the service role; signed-in users only need `SELECT` through their workspace.
- Note: `permission_mappings`, `notification_preferences` and `notification_deliveries` still carry legacy `owner_id`-only policies. They are outside the five-table scope of this review and need the same workspace-scoped cleanup in a follow-up.

### HTML injection review

- All values from the database or from users (integration names, provider labels, messages, URLs, channel names, emails, delivery errors) pass through `nxEscape()` or are set with `textContent`.
- Inline event handlers (`onclick=`) were replaced with delegated `data-*` listeners; CSP already blocks inline scripts.
- Inline `style=` attributes were replaced with CSS classes or CSSOM property writes, so `style-src` no longer needs `'unsafe-inline'`.

### Content Security Policy

- `index.html` keeps the CSP meta tag with `default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, and now `style-src 'self' https://fonts.googleapis.com` (no `'unsafe-inline'`).
- `frame-ancestors` cannot be set in a `<meta>` CSP tag, and GitHub Pages does not send custom response headers. If clickjacking protection matters, put the site behind Cloudflare (Transform Rules / Response Header Modification) or Netlify (`_headers`) and send `Content-Security-Policy: frame-ancestors 'none'` as an HTTP header.

### Session storage XSS tradeoff

- The Supabase Auth session (access and refresh tokens) is kept in `localStorage` so users stay signed in across reloads. Any successful XSS on the origin could read it. An HttpOnly cookie session needs a server-side session endpoint, which a static GitHub Pages site cannot provide. No token is logged to the console.

## Project structure and local commands

- `index.html` — single page shell. Local CSS, JS and favicon links share one content hash (`?v=<hash>`).
- `styles.css` — single merged stylesheet (base layout, theme layers, Studio theme, polish and cross-browser rules, in that cascade order).
- `supabase.js` — Supabase Auth session, workspace loading, data pages, Schema Lab, error helpers.
- `app.js` — navigation, modal/forms, data pages for connections/notifications/plans/launch, hash routing, and optional UI enhancements (sounds, motion, empty-state illustrations).
- `scripts/update-version.mjs` (`npm run version`) — recomputes the content hash and stamps every `?v=` reference in `index.html`. Run it after changing `styles.css`, `supabase.js`, `app.js` or `favicon.svg`.
- `scripts/smoke-check.mjs` — static integrity checks (IDs, labels, resources, CSP).
- `npm run test:security` — checks browser files for server-only secret markers and Edge Function guards.
- `npm run test:e2e` — Playwright tests on 9 projects (Chrome, Firefox, Safari/WebKit, Edge, Pixel, iPhone, phone landscape, Chromium tablet, WebKit tablet).

Run the site locally:

```
cd site
python3 -m http.server 4173 --bind 127.0.0.1
# open http://127.0.0.1:4173/
node scripts/smoke-check.mjs
npm run test:security
npm run test:e2e
```

Note: the smoke test (`tests/e2e/smoke.spec.mjs`) mocks Supabase with `page.route`, so it needs no credentials and does not touch the live database. It loads the page, opens the auth dialog, signs in, adds an integration with an HTTPS health endpoint, and asserts there are no console errors, page errors or CSP violations. It does not prove real Supabase credentials, RLS or provider OAuth; check those with a real test account on the live site.

## Manual test checklist

1. **Sign up / sign in**: choose Sign in, create an account with an email you control, confirm it if Supabase requests it, sign in. No "Invalid API key" error appears.
2. **Session**: reload the page; the email and workspace selector stay visible. Sign out; demo mode returns and the session is gone.
3. **Add integration**: signed in, choose Add integration, enter a name and a public HTTPS health endpoint, save. The row appears in Overview and on Integrations.
4. **Endpoint validation**: try `http://`, `localhost`, an IP address, a non-443 port, or a URL with query credentials; the save is rejected with a clear message.
5. **Edit / delete**: Edit loads saved values and saves changes; Delete asks for confirmation and removes the row (audit entry remains).
6. **Run check**: Run check shows "Running endpoint check…" and then a status/latency toast or a clear error.
7. **Workspace**: after sign-in, the sidebar shows the active workspace name. Switching workspace reloads data. Creating a workspace asks for a name.
8. **All 13 sidebar pages**: Overview, Integrations, API Tests, Security review, Events, Alerts, Permissions, Schema Lab, Audit log, External connections, Notifications, Plans & billing, Launch checklist open with real states (signed-out pages ask for sign-in; no fake records).
9. **Demo / prototype labels**: footer shows "Demo platform · Prototype v0.1", the workspace button shows the demo plan when signed out, and the Add integration dialog states that email alerts are not configured.
10. **Permissions**: add, edit and delete a permission mapping for an integration; the form validates the name and reloads the list.
11. **Schema Lab**: Validate JSON works locally with an example and an invalid sample; Reset example restores defaults.
12. **Error handling**: with DevTools offline, saving/refreshing shows a friendly connection message; an expired/invalid session returns you to sign-in (no silent failure).
13. **Console and CSP**: DevTools console shows no errors and no "Refused to apply inline style/script" CSP messages while browsing every page.
14. **Mobile**: at phone width the menu button opens and closes the sidebar; at 360px no page scrolls sideways.
