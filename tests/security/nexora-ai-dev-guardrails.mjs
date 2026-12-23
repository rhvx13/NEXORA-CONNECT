import fs from "node:fs";
import assert from "node:assert/strict";

const source = fs.readFileSync("supabase/functions/nexora-ai-dev/index.ts", "utf8");
const html = fs.readFileSync("ai-team.html", "utf8");
const script = fs.readFileSync("ai-team.js", "utf8");
const workspace = fs.readFileSync("supabase.js", "utf8");

assert.match(source, /requireWorkspaceMember/);
assert.match(source, /client\.auth\.getUser\(token\)/);
assert.match(source, /workspace_members/);
assert.match(source, /checkRateLimit/);
assert.match(source, /OPENROUTER_API_KEY/);
assert.match(source, /discoverFreeModels/);
assert.match(source, /for \(const model of models\)/);
assert.match(source, /OPENROUTER_ACCOUNT_LIMIT/);
assert.match(source, /ALL_FREE_MODELS_FAILED/);
assert.match(source, /validateMessages/);
assert.doesNotMatch(source, /eval\s*\(/);
assert.doesNotMatch(source, /new Function\s*\(/);

assert.match(html, /nxChatClearAll/);
assert.doesNotMatch(html, /nx-chat-model-picker/);
assert.doesNotMatch(html, /All models/i);
assert.match(script, /function deleteConversation/);
assert.match(script, /function deleteAllConversations/);
assert.match(script, /nxChatClearAll/);
assert.match(script, /localStorage\.setItem\(NX_AI_HISTORY_KEY/);
assert.doesNotMatch(script, /nxChatModel/);
assert.match(script, /A failed provider request is not an assistant reply/);
assert.doesNotMatch(script, /conversation\.messages\.push\(\{role:"assistant",content:"Unable to answer:/);
assert.match(workspace, /Unavailable · secure egress/);
assert.doesNotMatch(workspace, /functions\/v1\/run-integration-check/);

console.log("NEXORA AI chat security and UI regression checks passed.");
