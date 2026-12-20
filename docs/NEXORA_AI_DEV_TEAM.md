# NEXORA AI Development Team — supervised MVP

## Purpose

NEXORA AI is a supervised development assistant for the existing NEXORA CONNECT repository. It uses NVIDIA Nemotron to prepare a plan and complete file proposals. An owner or workspace admin must review the proposal and explicitly approve the exact signed content before the backend creates a GitHub draft pull request.

## Current MVP scope

- One NVIDIA model for planning and code generation: `nvidia/nemotron-3.5-lightning-30b-a3b`.
- Supabase Edge Function validates the signed-in user and owner/admin workspace membership.
- The proposal is signed server-side with HMAC. Editing the proposal in browser storage invalidates the signature.
- Existing-file edits use exact, unique search/replace matches in `index.html`, `app.js`, and `styles.css`; new files may be added under `ai-team/`, `docs/`, and `tests/`.
- The approval action creates a separate branch and a **draft** pull request against `main`.
- No merge, deployment, production database migration, or production Edge Function update is performed.
- No billing, checkout, subscription, or payment work is included.

## Required Supabase Edge Function secrets

Set these in Supabase Dashboard → Edge Functions → Secrets:

- `NVIDIA_API_KEY` — NVIDIA API Catalog key.
- `NEXORA_GITHUB_TOKEN` — fine-grained GitHub token for `rhvx13/NEXORA-CONNECT`, with Contents read/write and Pull requests read/write. Do not grant administration, Actions, or workflow permissions.
- `NEXORA_PROPOSAL_SIGNING_SECRET` — a long random secret (at least 32 random characters).
- `NVIDIA_MODEL` — optional override; defaults to `nvidia/nemotron-3.5-lightning-30b-a3b`.

The function also reads Supabase's injected `SUPABASE_URL` and publishable-key environment values. Never put any of these secrets in browser JavaScript, GitHub files, screenshots, or chat messages.

## Deploying the function (owner action)

The source files are `supabase/functions/nexora-ai-dev/index.ts` and `supabase/functions/nexora-ai-dev/deno.json` (the Deno config enables automatic npm dependency resolution). Include both files when deploying the function as `nexora-ai-dev`, with JWT verification enabled. Keep `verify_jwt = true`. Do not disable authentication to fix CORS or authorization errors.

The current function CORS policy allows only the GitHub Pages origin `https://rhvx13.github.io`. If the site hostname changes, update the allowlist in a reviewed code change.

## User workflow

1. Sign in to NEXORA CONNECT and select a workspace.
2. Open the AI Development Team page and describe one focused change.
3. Review the summary, plan, complete file contents, test plan, and risks.
4. Select **Approve and create draft PR** only if the exact proposal is acceptable.
5. Review the draft PR and wait for GitHub Actions checks.
6. Merge and deploy remain separate human decisions.

## Security boundaries and limitations

- The browser holds only the Supabase publishable key and the user's existing access token. Provider keys remain server-side.
- The function rejects non-owner/admin workspace members and requests from unexpected browser origins.
- Proposals are limited to four files and 90,000 characters per file. Paths outside the allowlist are rejected.
- A per-isolate rate limit allows at most three actions per minute per user. This is a lightweight abuse guard, not a durable global quota.
- The four specialist roles are internal stages performed by one Nemotron model call, not four independent models.\n- The MVP does not persist proposal history in Supabase. A proposal remains in the current browser session until rejected or approved; the GitHub draft PR becomes the review/audit artifact after approval.
- The function does not run arbitrary shell commands or execute generated code. GitHub Actions performs the repository's normal checks on the draft PR.
- The model can produce incorrect code. A generated proposal is not proof of correctness, and passing CI is not a security certification.
- NVIDIA's free prototype endpoint is subject to account access, model availability, rate limits, and service terms. Free access is not unlimited or a production SLA.
- The MVP deliberately cannot modify `supabase.js`, Supabase migrations, Edge Functions, GitHub Actions workflows, package manifests, lockfiles, or secret configuration. Those changes require a separate reviewed engineering workflow.

## Free-tier expectations

The application code and orchestration are designed to run on the existing GitHub Pages and Supabase setup. NVIDIA prototype endpoints may be used at no charge while the account's free access is available, but limits and availability can change. No paid partner endpoint is configured.

## Release gate

Do not deploy this function or configure repository write access until:
- The draft PR is reviewed.
- Static security checks and existing CI pass.
- The function is tested with an owner account and a non-admin account.
- The secret values are configured in Supabase by the project owner.
- The owner confirms the GitHub token is repository-scoped and has only the permissions listed above.

No production merge or deployment is authorized by this implementation PR.
