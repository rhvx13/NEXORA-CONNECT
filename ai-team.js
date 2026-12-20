const NX_AI_URL = "https://eedjvenirllpcwaasbjn.supabase.co";
const NX_AI_KEY = "sb_publishable_T3tUbLp25AUuUwWO25CbOw_iw6YDWN2";
const NX_AI_SESSION_KEY = "nexora_auth_session_v1";
const NX_AI_WORKSPACE_KEY = "nx_active_workspace";
const NX_AI_FUNCTION = NX_AI_URL + "/functions/v1/nexora-ai-dev";
const NX_AI_STORAGE = "nexora_ai_dev_proposal_v1";
const $ = (id) => document.getElementById(id);
let currentProposal = null;
let currentSignature = null;


function addChatMessage(message, role) {
  const host = $("nxAiConversation");
  if (!host) return;
  const row = document.createElement("div");
  row.className = "nx-ai-message " + (role === "user" ? "nx-ai-user-message" : "nx-ai-assistant-message");
  const avatar = document.createElement("span");
  avatar.className = "nx-ai-message-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = role === "user" ? "You" : "N";
  const bubble = document.createElement("div");
  bubble.className = "nx-ai-bubble";
  bubble.textContent = message;
  row.append(avatar, bubble);
  host.appendChild(row);
  host.scrollTop = host.scrollHeight;
}

function getContext() {
  try {
    const session = JSON.parse(localStorage.getItem(NX_AI_SESSION_KEY) || "null");
    const workspaceId = localStorage.getItem(NX_AI_WORKSPACE_KEY);
    if (!session || !session.access_token) throw new Error("Sign in to NEXORA CONNECT first.");
    if (!workspaceId) throw new Error("Select a workspace in NEXORA CONNECT first.");
    if (session.expires_at && Number(session.expires_at) <= Math.floor(Date.now() / 1000)) {
      throw new Error("Your session may have expired. Return to NEXORA CONNECT and sign in again.");
    }
    return { session, workspaceId };
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("Your saved session could not be read. Sign in again from NEXORA CONNECT.");
    throw error;
  }
}

async function callFunction(payload) {
  const { session } = getContext();
  const response = await fetch(NX_AI_FUNCTION, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": NX_AI_KEY,
      "Authorization": "Bearer " + session.access_token
    },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const messages = {
      401: "Your session expired. Sign in again from NEXORA CONNECT.",
      403: "Only a workspace owner or admin can use the development team.",
      429: "The free request limit was reached. Wait a moment and try again.",
      503: "The AI service is temporarily unavailable. Please try again later."
    };
    throw new Error(messages[response.status] || data.error || "The AI service could not complete the request.");
  }
  return data;
}

function setMessage(message, isError) {
  $("nxAiMessage").textContent = message;
  $("nxAiMessage").classList.toggle("is-error", !!isError);
}

function renderList(id, items, fallback) {
  const host = $(id);
  host.replaceChildren();
  (Array.isArray(items) && items.length ? items : [fallback]).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = String(item);
    host.appendChild(li);
  });
}

function showProposal(proposal, signature) {
  currentProposal = proposal;
  currentSignature = signature;
  $("nxAiSummary").textContent = proposal.summary || "Development proposal";
  renderList("nxAiPlan", proposal.plan, "Review the proposed changes.");
  renderList("nxAiTests", proposal.tests, "Run the repository's existing automated checks.");
  renderList("nxAiRisks", proposal.risks, "No additional risks were reported; review the diff carefully.");
  const files = $("nxAiFiles");
  files.replaceChildren();
  (proposal.edits || []).forEach((edit) => {
    const details = document.createElement("details");
    details.className = "nx-ai-file";
    const summary = document.createElement("summary");
    summary.textContent = edit.path + " — " + (edit.purpose || "Existing-file edit");
    const pre = document.createElement("pre");
    pre.textContent = "EXACT MATCH TO REPLACE:\n" + edit.search + "\n\nPROPOSED REPLACEMENT:\n" + edit.replace;
    details.append(summary, pre);
    files.appendChild(details);
  });
  (proposal.files || []).forEach((file) => {
    const details = document.createElement("details");
    details.className = "nx-ai-file";
    const summary = document.createElement("summary");
    summary.textContent = file.path + " — " + (file.purpose || "New file");
    const pre = document.createElement("pre");
    pre.textContent = "NEW FILE CONTENT:\n" + file.content;
    details.append(summary, pre);
    files.appendChild(details);
  });
  $("nxAiFileCount").textContent = String((proposal.edits || []).length) + " edit(s) · " + String((proposal.files || []).length) + " new file(s)";
  $("nxAiProposal").classList.remove("hidden");
  $("nxAiResult").classList.add("hidden");
  try { sessionStorage.setItem(NX_AI_STORAGE, JSON.stringify({ proposal, signature })); } catch (_) {}
  $("nxAiProposal").scrollIntoView({ behavior: "smooth", block: "start" });
}

$("nxAiPrompt").addEventListener("input", () => {
  $("nxAiCount").textContent = $("nxAiPrompt").value.length + " / 4000";
});

$("nxAiPrompt").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    $("nxAiGenerate").click();
  }
});

$("nxAiGenerate").addEventListener("click", async () => {
  const prompt = $("nxAiPrompt").value.trim();
  if (prompt.length < 20) {
    setMessage("Describe the expected change in at least 20 characters.", true);
    return;
  }
  let context;
  try { context = getContext(); } catch (error) { setMessage(error.message, true); addChatMessage(error.message, "assistant"); return; }
  addChatMessage(prompt, "user");
  $("nxAiPrompt").value = "";
  $("nxAiCount").textContent = "0 / 4000";
  const button = $("nxAiGenerate");
  button.disabled = true;
  button.innerHTML = "<span>Thinking…</span>";
  setMessage("NEXORA AI is thinking…", false);
  try {
    const data = await callFunction({ action: "propose", workspace_id: context.workspaceId, prompt });
    showProposal(data.proposal, data.signature);
    addChatMessage("I have prepared a development proposal. Review the plan and proposed code changes below, then approve or reject them.", "assistant");
    setMessage("Proposal ready.", false);
  } catch (error) {
    setMessage(error.message || "I could not complete that request.", true);
    addChatMessage(error.message || "I could not complete that request. Please try again.", "assistant");
  } finally {
    button.disabled = false;
    button.innerHTML = "<span>Send</span><span aria-hidden=\"true\">↑</span>";
  }
});

$("nxAiReject").addEventListener("click", () => {
  currentProposal = null;
  currentSignature = null;
  try { sessionStorage.removeItem(NX_AI_STORAGE); } catch (_) {}
  $("nxAiProposal").classList.add("hidden");
  setMessage("Proposal rejected.", false);
  addChatMessage("The proposal was rejected. No repository changes were made. Tell me what you would like to change.", "assistant");
});

$("nxAiApprove").addEventListener("click", async () => {
  if (!currentProposal || !currentSignature) {
    setMessage("There is no proposal ready for approval.", true);
    return;
  }
  const confirmed = window.confirm("Approve these exact files and create a DRAFT pull request on GitHub? Nothing will be merged or deployed.");
  if (!confirmed) return;
  let context;
  try { context = getContext(); } catch (error) { setMessage(error.message, true); return; }
  const button = $("nxAiApprove");
  button.disabled = true;
  button.textContent = "Creating draft pull request…";
  try {
    const result = await callFunction({
      action: "approve",
      workspace_id: context.workspaceId,
      proposal: currentProposal,
      signature: currentSignature
    });
    $("nxAiProposal").classList.add("hidden");
    $("nxAiResult").classList.remove("hidden");
    $("nxAiResultText").textContent = "A draft pull request was created. Review the complete diff and wait for all GitHub checks before considering a merge.";
    $("nxAiPrLink").href = result.pull_request_url;
    try { sessionStorage.removeItem(NX_AI_STORAGE); } catch (_) {}
    $("nxAiResult").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    setMessage(error.message || "Could not create the draft pull request.", true);
  } finally {
    button.disabled = false;
    button.innerHTML = "Approve and create draft PR <span>→</span>";
  }
});

try {
  const saved = JSON.parse(sessionStorage.getItem(NX_AI_STORAGE) || "null");
  if (saved && saved.proposal && saved.signature) showProposal(saved.proposal, saved.signature);
} catch (_) {}

try {
  getContext();
  setMessage("Workspace session detected. Your requests will be checked against workspace permissions.", false);
} catch (error) {
  setMessage(error.message, true);
}
