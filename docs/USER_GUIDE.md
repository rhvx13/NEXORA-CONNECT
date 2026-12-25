# NEXORA CONNECT — User Guide

NEXORA CONNECT is an early-stage workspace for saving integration records and monitoring public HTTPS health endpoints. This guide describes the current prototype, not planned features.

## 1. Open the workspace

Visit the published app:

https://rhvx13.github.io/NEXORA-CONNECT/

The dashboard can be viewed in demo mode. Demo mode is for exploring the interface; it does not represent a signed-in customer's private workspace.

## 2. Create an account or sign in

1. Select **Sign in** in the top bar.
2. Choose **Create account** if you do not already have an account.
3. Enter an email address you control and a password that meets the configured minimum.
4. Complete email confirmation if Supabase requests it.
5. Sign in to load your account-scoped workspace records.

Use a unique password. Do not share your password or recovery link.

## 3. Add an integration record

1. Sign in.
2. Select **Add integration**.
3. Enter a recognizable service name and choose its type.
4. Optionally enter a public HTTPS health endpoint that you own or are authorized to monitor.
5. Configure the expected status, optional Content-Type, and response-time limit if needed.
6. Enable scheduled monitoring only if you supplied a suitable endpoint.
7. Choose the interval and consecutive-failure threshold.
8. Save the record.

Saving an integration creates a workspace record. It does not authorize or connect an external provider account. Never enter API keys, passwords, private URLs, or other secrets in the endpoint field.

## 4. Run and review health checks

The current monitor sends a HEAD request to the configured public HTTPS endpoint. It records check status and latency, and can evaluate the configured response metadata. Scheduled checks run only for integrations with monitoring enabled and when their interval is due.

The dashboard can show:
- Saved integration records.
- Latest recorded health status.
- Recorded check latency and history.
- In-app alerts opened after the configured consecutive-failure threshold.
- Alert resolution after a successful recovery check.

A health check is a limited endpoint availability signal. It is not a full integration test and does not validate application workflows, response bodies, or JSON schemas.

## 5. Review workspace sections

- **Integrations:** view, edit, manually check, and delete saved connector records.
- **API Tests:** review recorded endpoint check information.
- **Events:** review events available to the signed-in account.
- **Alerts:** review open and resolved in-app monitoring alerts.
- **Permissions:** maintain governance notes and permission-mapping metadata.
- **Audit Log:** review recorded integration lifecycle changes.
- **Schema Lab:** validate pasted JSON samples locally in the browser against a supported subset of JSON Schema.
- **External Connections:** connect Slack, HubSpot, or Salesforce through the server-side OAuth flow. A connection is available only after an authorized project owner registers each provider app and configures its client ID, client secret, and the OAuth encryption key in Supabase. Until then, the page shows the missing server settings and keeps Connect disabled.
- **Notifications:** save account-scoped preferences for email and Slack, send a test message, and review actual delivery attempts. Email requires a verified sender plus Resend server settings, and delivery is restricted to the confirmed email address on the workspace account. Slack requires a connected workspace, the required bot scopes, and the bot added to the selected channel. Custom webhooks are not supported.
- **Security & Launch:** review outstanding launch requirements. Acknowledgements are stored in the current browser only.

## 6. Password recovery

1. Open the sign-in panel.
2. Enter your account email.
3. Select **Forgot password?**
4. Follow the email link and return to the published HTTPS site.
5. Set a new password.

If the link is expired, request a new one. Never share a password-reset link.

## 7. Current limitations

NEXORA CONNECT is a prototype and is not presented as production-ready:
- OAuth and outbound email/Slack delivery code is implemented, but live provider operation is not confirmed until authorized project-owner credentials are configured and end-to-end delivery tests pass.
- Custom webhook delivery is not implemented.
- No payment checkout, paid subscription, or billing system.
- Permission mappings are manually maintained notes and are not enforced by third-party providers.
- Schema Lab is local sample validation, not live response inspection.
- Security Review is informational and is not a penetration test or certification.

Before using real customer or business data, complete the release test checklist and arrange a broader security and privacy review.


## 7. Production readiness

The current prototype scope, verified security controls, open security findings, provider-connection requirements, and billing prerequisites are documented in [Production Readiness](PRODUCTION_READINESS.md). OAuth and email/Slack notification workflows are implemented but require server-side provider configuration and live verification. Custom webhooks and payment checkout are not active. Never enter provider secrets or payment details into the browser app.
