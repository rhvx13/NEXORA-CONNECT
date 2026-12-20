import fs from "node:fs";
import assert from "node:assert/strict";

const source = fs.readFileSync("supabase/functions/nexora-ai-dev/index.ts", "utf8");
const html = fs.readFileSync("ai-team.html", "utf8");
const script = fs.readFileSync("ai-team.js", "utf8");

assert.match(source, /verifyProposal/);
assert.match(source, /verifyProposal\(proposal, signature, user\.id, workspaceId\)/);
assert.match(source, /signProposal\(proposal, userId, workspaceId\)/);
assert.match(source, /signProposal\(proposal, user\.id, workspaceId\)/);
assert.match(source, /HMAC/);
assert.match(source, /requireWorkspaceAdmin/);
assert.match(source, /\["owner", "admin"\]/);
assert.match(source, /draft:\s*true/);
assert.match(source, /BASE_BRANCH\s*=\s*"main"/);
assert.match(source, /function allowedEditPath/);
assert.match(source, /function allowedNewPath/);
assert.match(source, /\["index.html", "app.js", "styles.css"\]/);
assert.match(source, /PATCH_CONTEXT_MISMATCH/);
assert.match(source, /MAX_FILES\s*=\s*4/);
assert.match(source, /MAX_EDITS\s*=\s*8/);
assert.match(source, /MAX_FILE_BYTES\s*=\s*90000/);
assert.match(source, /OPENROUTER_API_KEY/);
assert.match(source, /NEXORA_GITHUB_TOKEN/);
assert.match(source, /NEXORA_PROPOSAL_SIGNING_SECRET/);
assert.doesNotMatch(source, /eval\s*\(/);
assert.doesNotMatch(source, /new Function\s*\(/);
assert.doesNotMatch(source, /service_role\s*[:=]\s*["'][^"']+/i);
assert.match(html, /id="nxAiApprove"/);
assert.match(html, /Approve changes/);
assert.match(html, /id="nxAiConversation"/);
assert.match(html, /Message NEXORA AI/);
assert.doesNotMatch(html, /OpenRouter|One model, four specialist passes|AI Architect|AI Developer/);
assert.match(html, /draft pull request/i);
assert.match(script, /window\.confirm/);
assert.match(script, /sessionStorage/);

console.log("NEXORA AI development-team guardrails passed.");
