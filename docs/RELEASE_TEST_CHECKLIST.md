# NEXORA CONNECT — Release Test Checklist

Use this checklist before inviting anyone to try the workspace. It is a manual browser checklist; checking a box here does not run a test automatically.

## 1. Automated browser checks

- [x] GitHub Actions Playwright: desktop Chromium passed.
- [x] GitHub Actions Playwright: Firefox passed.
- [x] GitHub Actions Playwright: WebKit passed.
- [x] GitHub Actions Playwright: mobile Chromium passed.
- [x] Browser-facing server-secret source scan passed in all four jobs.
- [ ] Repeat the suite after any later code change; a previous passing run does not validate future commits.

Latest evidence: QA head `601ca76df8718593c0c0433d3b85d884f86b9a9a`; workflow runs [Playwright #49650649090](https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49650649090), [Edge checks #49650649291](https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49650649291), and [PR validation #49650649178](https://github.com/rhvx13/NEXORA-CONNECT/actions/runs/49650649178) all passed.

## 1. Public site and navigation

- [ ] Open https://rhvx13.github.io/NEXORA-CONNECT/ in a fresh browser tab.
- [ ] Confirm the page loads over HTTPS without a browser error.
- [ ] Navigate through Dashboard, Integrations, Events, Permissions, Alerts, Audit Log, External Connections, Schema Lab, Security Review.
- [ ] Check the layout at a narrow mobile width and confirm controls remain readable and usable.
- [ ] Refresh a page and confirm it returns to the app rather than a GitHub Pages 404.

## 2. Keyboard and dialog accessibility

- [ ] Open the authentication dialog and confirm focus moves to the email or password field.
- [ ] Use Tab and Shift+Tab repeatedly and confirm focus stays inside the authentication dialog.
- [ ] Press Escape and confirm the authentication dialog closes and focus returns to the control that opened it.
- [ ] Open the Add integration dialog from the overview and another workspace page; confirm focus stays inside while open and returns to the opener when closed.
- [ ] Test dialog close, cancel, Escape, and backdrop-click behavior.
- [ ] Open the mobile navigation and confirm its expanded state is announced and it closes after navigation, outside click, or Escape.
- [ ] Where available, review the dialogs and navigation with a screen reader; confirm each control has a useful accessible name.

## 3. Authentication and account boundaries

- [ ] Create a test account using an address you control and a unique test password.
- [ ] Complete any email confirmation step required by the current Supabase Auth settings.
- [ ] Sign out, then sign in again.
- [ ] Use the password-reset flow and confirm the recovery link returns to the published HTTPS site.
- [ ] Test a session close to expiry while several workspace requests happen together; confirm it refreshes once and does not unexpectedly sign the account out.
- [ ] Sign out while a refresh is pending, then confirm the old refresh response cannot restore the signed-out session.
- [ ] Sign out and confirm account-only workspace data is not shown as if it belonged to a signed-out user.
- [ ] If testing with two accounts, verify each account sees only its own records.

Do not use a real customer's account or business data for this test. Never paste passwords, access tokens, service-role keys, or provider secrets into issues, chat, or repository files.

## 4. Integration records and monitoring

- [ ] Sign in and add a public HTTPS health endpoint that you own or are authorized to test.
- [ ] Confirm the integration record appears in the workspace.
- [ ] Run a manual check and confirm the resulting status and latency are displayed.
- [ ] Confirm a scheduled check appears when the configured interval becomes due.
- [ ] Confirm an in-app alert appears after the configured consecutive-failure threshold.
- [ ] Restore the endpoint and confirm the alert resolves after a successful check.
- [ ] Delete the test integration and confirm it is removed from the workspace.

Monitoring currently uses public HTTPS endpoint checks and HEAD requests. It does not inspect response bodies, validate live JSON schemas, or connect to third-party provider APIs.

## 5. Other workspace features

- [ ] Add a permission-mapping record and confirm it appears in the Permissions section.
- [ ] Confirm integration lifecycle actions appear in the Audit Log.
- [ ] Open Schema Lab and test a valid JSON sample and an invalid sample locally.
- [ ] Sign in and confirm notification preference changes persist to the signed-in workspace account.
- [ ] Confirm the email notification recipient is read-only and matches the confirmed email on the signed-in account.
- [ ] Confirm External Connections shows provider setup status and keeps Connect disabled until required server settings exist.
- [ ] With an authorized provider sandbox, complete OAuth for each configured provider, verify the granted scopes, then disconnect and confirm the connection is removed.
- [ ] Salesforce PKCE S256 is implemented in the QA branch with an encrypted, one-time verifier; complete a real Salesforce sandbox round-trip before enabling any PKCE-required app policy. The verifier is currently packed into the existing state_hash text field; move it to a dedicated encrypted column through a reviewed migration before production.
- [ ] Do not enable Slack's optional PKCE setting until its one-way app-setting change, verifier lifecycle, and refresh-token behavior have been reviewed and implemented. Do not infer standard HubSpot OAuth requirements from HubSpot's separate remote-MCP PKCE guide.
- [ ] HubSpot OAuth code exchange and refresh now target the date-versioned `/oauth/2026-03/token` endpoint in the QA branch; complete a real sandbox round-trip and confirm the scopes and refresh behavior.
- [ ] Confirm Notifications explains the Resend sender and Slack workspace/channel prerequisites.
- [ ] With owner-configured Resend and Slack sandbox credentials, send a test notification and verify the delivery history records the actual result.
- [ ] Trigger an authorized test alert and recovery; verify opened and resolved attempts and failures appear in delivery history. Dispatch the same alert/channel/event concurrently and sequentially; confirm only the worker that atomically reserves the deterministic delivery key contacts the provider. Confirm a deliberate test-notification click still creates a separate delivery. The QA branch flags zero-attempt reservations older than 10 minutes for manual review during scheduled monitor runs; verify this with a controlled test. It does not automatically resend ambiguous deliveries.
- [ ] Review [Production Readiness](PRODUCTION_READINESS.md) with the authorized project owner before any provider credentials, live integrations, or billing setup is considered.

## 6. Known launch blockers and limitations

- OAuth handlers for Slack, HubSpot, and Salesforce and email/Slack delivery workflows exist in the QA branch, but live operation remains unverified until an authorized project owner configures provider secrets and completes sandbox end-to-end tests.
- Salesforce PKCE S256 and the HubSpot date-versioned token endpoint are implemented in QA only; the deployed Supabase functions have not been updated.
- Custom webhook delivery is not implemented.
- Salesforce PKCE S256 is implemented in the QA branch but not yet sandbox-verified; Slack PKCE remains unimplemented/unverified. Do not enable provider policies that require or assume PKCE until their provider-specific flows are completed and tested.
- Alert notification dispatch suppresses repeated/concurrent workers with a deterministic delivery key and atomic reservation. This is not exactly-once delivery: provider timeouts can leave the external outcome uncertain. The QA branch flags abandoned zero-attempt reservations for manual review but does not implement automatic lease-based recovery or safe automatic resend.
- Permission mappings are governance notes and are not enforced at external providers.
- The Security Review page is a manual checklist, not a penetration test or certification.
- Supabase leaked-password protection is disabled on the current Free project.
- Scheduled monitor hostname validation resolves DNS before a separate native fetch and does not pin the validated IP; DNS rebinding/TOCTOU remains a launch blocker for arbitrary user-supplied endpoints. Do not treat endpoint monitoring as production-safe until a controlled outbound proxy or transport with verified DNS pinning and correct TLS hostname validation is implemented.
- The browser auth client still stores Supabase access/refresh session material in localStorage. This is not equivalent to an HttpOnly server-side session and increases exposure if script injection occurs; production deployment requires a reviewed session architecture and CSP/XSS hardening.
- A successful GitHub Actions deployment validates the configured build workflow, not the complete user experience.

## 7. Billing security test plan

- [ ] Review [Billing Security Test Plan](BILLING_SECURITY_TEST_PLAN.md) before any billing backend is implemented.
- [ ] Keep all DB, checkout, webhook, subscription, and invoice cases marked NOT RUN until a real isolated sandbox backend exists.
- [ ] Record test evidence only from synthetic accounts and provider sandbox events; never include payment credentials, secrets, or personal financial data.
- [ ] Do not enable payment collection based on static CI success or documentation completion.

## 8. Record test results

For each test session, record the date, browser/device, test account label (never its password), steps attempted, expected result, actual result, and any error message with personal data and tokens removed.

Do not describe the project as production-ready until authentication, account isolation, monitoring, recovery, and mobile browser flows have been tested end to end and the remaining security limitations have been reviewed.
