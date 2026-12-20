import fs from "node:fs";
import assert from "node:assert/strict";

const functionPath = "supabase/functions/nexora-ai-dev/index.ts";
const source = fs.readFileSync(functionPath, "utf8");
const html = fs.readFileSync("ai-team.html", "utf8");
const script = fs.readFileSync("ai-team.js", "utf8");

assert.match(source, /verifyProposal/);\nassert.match(source, /verifyProposal\\(proposal, signature, user.id, workspaceId\\)/);\nassert.match(source, /signProposal\\(proposal, userId, workspaceId\\)/);
assert.match(source, /HMAC/);
assert.match(source, /requireWorkspaceAdmin/);
assert.match(source, /\["owner", "admin"\]/);
assert.match(source, /draft:\s*true/);
assert.match(source, /BASE_BRANCH\s*=\s*"main"/);
assert.match(source, /function allowedPath/);
assert.match(source, /path === "index\.html"/);
assert.match(source, /path\.startsWith\("ai-team\/"\)/);
assert.match(source, /path\.startsWith\("docs\/"\)/);
assert.match(source, /path\.startsWith\("tests\/"\)/);
assert.match(source, /MAX_FILES\s*=\s*4/);
assert.match(source, /MAX_FILE_BYTES\s*=\s*90000/);
assert.match(source, /NVIDIA_API_KEY/);
assert.match(source, /NEXORA_GITHUB_TOKEN/);
assert.match(source, /NEXORA_PROPOSAL_SIGNING_SECRET/);
assert.doesNotMatch(source, /eval\s*\(/);
assert.doesNotMatch(source, /new Function\s*\(/);
assert.doesNotMatch(source, /service_role\s*[:=]\s*["'][^"']+/i);
assert.match(html, /Approve and create draft PR/);
assert.match(html, /No auto-merge/);\nassert.match(html, /One model, four specialist passes/);
assert.match(script, /window\.confirm/);
assert.match(script, /sessionStorage/);

console.log("NEXORA AI development-team guardrails passed.");
