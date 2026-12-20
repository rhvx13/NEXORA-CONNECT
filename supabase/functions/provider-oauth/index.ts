const BASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const APP_URL = "https://rhvx13.github.io/NEXORA-CONNECT/";
const CALLBACK_URL = BASE_URL + "/functions/v1/provider-oauth";
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://rhvx13.github.io",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
type Provider = "slack" | "hubspot" | "salesforce";
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function redirect(status: string, provider = "", message = "") {
  const url = new URL(APP_URL);
  url.searchParams.set("connection", status);
  if (provider) url.searchParams.set("provider", provider);
  if (message) url.searchParams.set("reason", message.slice(0, 120));
  url.hash = "connections";
  return Response.redirect(url.toString(), 303);
}
function base64(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)); }
function fromBase64(value: string) { return Uint8Array.from(atob(value), c => c.charCodeAt(0)); }
function base64url(bytes: Uint8Array) { return base64(bytes).split("+").join("-").split("/").join("_").split("=").join(""); }
function randomToken(size = 32) { const bytes = new Uint8Array(size); crypto.getRandomValues(bytes); return base64url(bytes); }
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, "0")).join("");
}
function config(provider: Provider) {
  const salesforceBase = (Deno.env.get("SALESFORCE_AUTH_BASE_URL") ?? "https://login.salesforce.com").replace(/\/+$/, "");
  if (salesforceBase !== "https://login.salesforce.com" && salesforceBase !== "https://test.salesforce.com") {
    throw new Error("Salesforce auth base must be login.salesforce.com or test.salesforce.com.");
  }
  const values = {
    slack: {
      clientId: Deno.env.get("SLACK_CLIENT_ID") ?? "",
      clientSecret: Deno.env.get("SLACK_CLIENT_SECRET") ?? "",
      authorizeUrl: "https://slack.com/oauth/v2/authorize",
      tokenUrl: "https://slack.com/api/oauth.v2.access",
      scopes: "chat:write,channels:read,groups:read",
      tokenAuth: "form",
    },
    hubspot: {
      clientId: Deno.env.get("HUBSPOT_CLIENT_ID") ?? "",
      clientSecret: Deno.env.get("HUBSPOT_CLIENT_SECRET") ?? "",
      authorizeUrl: "https://app.hubspot.com/oauth/authorize",
      tokenUrl: "https://api.hubspot.com/oauth/2026-03/token",
      scopes: "crm.objects.contacts.read crm.objects.companies.read",
      tokenAuth: "form",
    },
    salesforce: {
      clientId: Deno.env.get("SALESFORCE_CLIENT_ID") ?? "",
      clientSecret: Deno.env.get("SALESFORCE_CLIENT_SECRET") ?? "",
      authorizeUrl: salesforceBase + "/services/oauth2/authorize",
      tokenUrl: salesforceBase + "/services/oauth2/token",
      scopes: "api refresh_token",
      tokenAuth: "form",
    },
  } as const;
  return values[provider];
}
function encryptionKey() {
  const raw = Deno.env.get("NEXORA_OAUTH_ENCRYPTION_KEY") ?? "";
  if (!raw) throw new Error("Server-side OAuth encryption is not configured.");
  const bytes = fromBase64(raw);
  if (bytes.length !== 32) throw new Error("OAuth encryption key must be a base64-encoded 32-byte key.");
  return crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
async function encryptSecret(value: string) {
  const key = await encryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
  return { ciphertext: base64(new Uint8Array(ciphertext)), iv: base64(iv) };
}
async function decryptSecret(ciphertext: string, iv: string) {
  const key = await encryptionKey();
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(iv) }, key, fromBase64(ciphertext));
  return new TextDecoder().decode(clear);
}
async function rest(path: string, init: RequestInit = {}) {
  if (!BASE_URL || !SERVICE_KEY) throw new Error("Supabase server configuration is unavailable.");
  const response = await fetch(BASE_URL + "/rest/v1/" + path, {
    ...init,
    headers: { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const raw = await response.text();
  let data: any = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error("Database request failed (" + response.status + ").");
  return data;
}
async function authenticatedUser(req: Request) {
  const authorization = req.headers.get("Authorization") ?? "";
  const apiKey = req.headers.get("apikey") ?? "";
  if (!authorization.startsWith("Bearer ") || !apiKey) throw new Error("Sign in is required.");
  const response = await fetch(BASE_URL + "/auth/v1/user", { headers: { Authorization: authorization, apikey: apiKey } });
  if (!response.ok) throw new Error("Your session is invalid or expired. Sign in again.");
  const user = await response.json();
  if (!user?.id) throw new Error("Could not verify your account.");
  return user;
}
function validProvider(value: unknown): value is Provider {
  return value === "slack" || value === "hubspot" || value === "salesforce";
}
async function refreshTokenIfNeeded(provider: Provider, connection: any, credential: any) {
  const expiry = credential.token_expires_at ? new Date(credential.token_expires_at).getTime() : 0;
  if (!expiry || expiry > Date.now() + 5 * 60_000 || !credential.refresh_token_ciphertext) {
    return await decryptSecret(credential.access_token_ciphertext, credential.access_token_iv);
  }
  const cfg = config(provider);
  const refreshToken = await decryptSecret(credential.refresh_token_ciphertext, credential.refresh_token_iv);
  const form = new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: cfg.clientId, client_secret: cfg.clientSecret });
  const response = await fetch(cfg.tokenUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form });
  const tokens = await response.json().catch(() => ({}));
  if (!response.ok || !tokens.access_token) throw new Error("Provider token refresh failed. Reconnect this account.");
  const access = await encryptSecret(tokens.access_token);
  const refreshed = tokens.refresh_token ? await encryptSecret(tokens.refresh_token) : { ciphertext: credential.refresh_token_ciphertext, iv: credential.refresh_token_iv };
  await rest("provider_credentials?on_conflict=connection_id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      connection_id: connection.id, owner_id: connection.owner_id,
      access_token_ciphertext: access.ciphertext, access_token_iv: access.iv,
      refresh_token_ciphertext: refreshed.ciphertext, refresh_token_iv: refreshed.iv,
      token_expires_at: tokens.expires_in ? new Date(Date.now() + Number(tokens.expires_in) * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    }),
  });
  return tokens.access_token;
}
async function finishCallback(url: URL) {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const stateSegments = typeof state === "string" ? state.split(".") : [];
  const stateProvider = stateSegments.length === 2 ? stateSegments[0] : "";
  const callbackProvider = url.searchParams.get("provider");
  const providerValue = callbackProvider ?? stateProvider;
  if (url.searchParams.get("error")) return redirect("error", validProvider(providerValue) ? providerValue : "", "authorization_denied");
  if (!validProvider(providerValue) || !code || !state || state.length > 256 ||
      stateSegments.length !== 2 || stateSegments[0] !== providerValue || !stateSegments[1]) {
    return redirect("error", "", "invalid_callback");
  }
  const provider = providerValue;
  const stateHash = await sha256(state);
  // The state digest is stored independently from the encrypted PKCE verifier.
  const rows = await rest("provider_oauth_states?select=id,owner_id,workspace_id,provider,expires_at,state_hash,pkce_verifier_ciphertext,pkce_verifier_iv&state_hash=eq." + stateHash + "&provider=eq." + provider + "&expires_at=gt." + encodeURIComponent(new Date().toISOString()) + "&limit=1");
  const candidate = Array.isArray(rows) ? rows[0] : null;
  if (!candidate) return redirect("error", provider, "state_expired_or_invalid");

  // Consume the one-time state atomically. Only the callback that actually
  // deletes the still-valid row may exchange the authorization code.
  const consumed = await rest(
    "provider_oauth_states?id=eq." + encodeURIComponent(candidate.id) +
      "&state_hash=eq." + encodeURIComponent(candidate.state_hash) +
      "&provider=eq." + provider +
      "&expires_at=gt." + encodeURIComponent(new Date().toISOString()),
    { method: "DELETE", headers: { Prefer: "return=representation" } },
  );
  const saved = Array.isArray(consumed) ? consumed[0] : null;
  if (!saved) return redirect("error", provider, "state_expired_or_invalid");
  const cfg = config(provider);
  if (!cfg.clientId || !cfg.clientSecret) return redirect("error", provider, "provider_not_configured");
  try {
    const form = new URLSearchParams({
      grant_type: "authorization_code", code, redirect_uri: CALLBACK_URL,
      client_id: cfg.clientId, client_secret: cfg.clientSecret,
    });
    if (provider === "salesforce") {
      if (!saved.pkce_verifier_ciphertext || !saved.pkce_verifier_iv) throw new Error("PKCE verifier is unavailable.");
      form.set("code_verifier", await decryptSecret(saved.pkce_verifier_ciphertext, saved.pkce_verifier_iv));
    }
    const response = await fetch(cfg.tokenUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form });
    const tokens = await response.json().catch(() => ({}));
    if (!response.ok || !tokens.access_token || (provider === "slack" && tokens.ok !== true)) return redirect("error", provider, "token_exchange_failed");
    const accountId = provider === "slack" ? String(tokens.team?.id ?? "") : provider === "hubspot" ? String(tokens.hub_id ?? "") : String(tokens.id ?? "");
    const displayName = provider === "slack" ? String(tokens.team?.name ?? "Slack workspace") : provider === "hubspot" ? "HubSpot portal " + (tokens.hub_id ?? "") : "Salesforce organization";
    const scopes = String(tokens.scope ?? cfg.scopes).split(/[ ,]+/).filter(Boolean);
    const connectionRows = await rest("provider_connections?on_conflict=workspace_id,provider", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({
        owner_id: saved.owner_id, workspace_id: saved.workspace_id, provider, provider_account_id: accountId,
        display_name: displayName.slice(0, 160), scopes, status: "connected",
        connected_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }),
    });
    const connection = Array.isArray(connectionRows) ? connectionRows[0] : null;
    if (!connection?.id) throw new Error("Could not save provider connection.");
    const access = await encryptSecret(tokens.access_token);
    const refresh = tokens.refresh_token ? await encryptSecret(tokens.refresh_token) : { ciphertext: null, iv: null };
    await rest("provider_credentials?on_conflict=connection_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({
        connection_id: connection.id, owner_id: saved.owner_id,
        access_token_ciphertext: access.ciphertext, access_token_iv: access.iv,
        refresh_token_ciphertext: refresh.ciphertext, refresh_token_iv: refresh.iv,
        token_expires_at: tokens.expires_in ? new Date(Date.now() + Number(tokens.expires_in) * 1000).toISOString() : null,
        updated_at: new Date().toISOString(),
      }),
    });
    return redirect("success", provider);
  } catch {
    return redirect("error", provider, "connection_save_failed");
  }
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method === "GET") {
    try { return await finishCallback(new URL(req.url)); }
    catch { return redirect("error", "", "callback_failed"); }
  }
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const user = await authenticatedUser(req);
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    if (action === "status") {
      const providers = (["slack", "hubspot", "salesforce"] as Provider[]).map(provider => {
        const cfg = config(provider);
        const missing = [];
        if (!cfg.clientId) missing.push(provider.toUpperCase() + "_CLIENT_ID");
        if (!cfg.clientSecret) missing.push(provider.toUpperCase() + "_CLIENT_SECRET");
        if (!Deno.env.get("NEXORA_OAUTH_ENCRYPTION_KEY")) missing.push("NEXORA_OAUTH_ENCRYPTION_KEY");
        return { provider, configured: missing.length === 0, missing };
      });
      return json({ providers, callback_url: CALLBACK_URL });
    }
    if (action === "start") {
      if (!validProvider(body.provider)) return json({ error: "Unsupported provider." }, 400);
      const provider = body.provider;
      const workspaceId = String(body.workspace_id ?? "");
      if (!workspaceId) return json({ error: "Select a workspace before connecting a provider." }, 400);
      const membership = await rest("workspace_members?select=workspace_id&workspace_id=eq." + encodeURIComponent(workspaceId) + "&user_id=eq." + encodeURIComponent(user.id) + "&limit=1");
      if (!Array.isArray(membership) || !membership.length) return json({ error: "You are not a member of this workspace." }, 403);
      const cfg = config(provider);
      if (!cfg.clientId || !cfg.clientSecret || !Deno.env.get("NEXORA_OAUTH_ENCRYPTION_KEY")) {
        return json({ error: "This provider is not configured by the project owner yet. No credentials should be entered in this page." }, 409);
      }
      // Carry the provider identifier inside the opaque state value so the
      // provider callback can be routed without relying on provider-specific
      // query parameters being preserved by the authorization server.
      const state = provider + "." + randomToken(32);
      const stateHash = await sha256(state);
      let pkceVerifierCiphertext: string | null = null;
      let pkceVerifierIv: string | null = null;
      let codeChallenge = "";
      if (provider === "salesforce") {
        const verifier = randomToken(64);
        codeChallenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
        const encryptedVerifier = await encryptSecret(verifier);
        pkceVerifierCiphertext = encryptedVerifier.ciphertext;
        pkceVerifierIv = encryptedVerifier.iv;
      }
      await rest("provider_oauth_states", {
        method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({
          owner_id: user.id, workspace_id: workspaceId, provider, state_hash: stateHash,
          pkce_verifier_ciphertext: pkceVerifierCiphertext,
          pkce_verifier_iv: pkceVerifierIv,
          expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
        }),
      });
      const authUrl = new URL(cfg.authorizeUrl);
      authUrl.searchParams.set("client_id", cfg.clientId);
      authUrl.searchParams.set("redirect_uri", CALLBACK_URL);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("state", state);
      authUrl.searchParams.set("scope", cfg.scopes);
      if (provider === "salesforce") {
        authUrl.searchParams.set("code_challenge", codeChallenge);
        authUrl.searchParams.set("code_challenge_method", "S256");
      }
      return json({ redirect_url: authUrl.toString() });
    }
    if (action === "channels") {
      const workspaceId = String(body.workspace_id ?? "");
      let connectionRows;
      if (workspaceId) {
        const membership = await rest("workspace_members?select=workspace_id&workspace_id=eq." + encodeURIComponent(workspaceId) + "&user_id=eq." + encodeURIComponent(user.id) + "&limit=1");
        if (!Array.isArray(membership) || !membership.length) return json({ error: "You are not a member of this workspace." }, 403);
        connectionRows = await rest("provider_connections?select=id,owner_id,provider&workspace_id=eq." + encodeURIComponent(workspaceId) + "&provider=eq.slack&status=eq.connected&limit=1");
      } else {
        connectionRows = await rest("provider_connections?select=id,owner_id,provider&owner_id=eq." + encodeURIComponent(user.id) + "&provider=eq.slack&status=eq.connected&limit=1");
      }
      const connection = Array.isArray(connectionRows) ? connectionRows[0] : null;
      if (!connection) return json({ error: "Connect Slack before selecting a notification channel." }, 409);
      const credentials = await rest("provider_credentials?select=access_token_ciphertext,access_token_iv,refresh_token_ciphertext,refresh_token_iv,token_expires_at&connection_id=eq." + encodeURIComponent(connection.id) + "&limit=1");
      const credential = Array.isArray(credentials) ? credentials[0] : null;
      if (!credential) return json({ error: "Slack authorization data is unavailable. Reconnect Slack." }, 409);
      const token = await refreshTokenIfNeeded("slack", connection, credential);
      const response = await fetch("https://slack.com/api/conversations.list?types=public_channel,private_channel&exclude_archived=true&limit=200", { headers: { Authorization: "Bearer " + token } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.ok !== true) return json({ error: "Could not load Slack channels. Confirm the app has channels:read and groups:read scopes." }, 502);
      const channels = (Array.isArray(data.channels) ? data.channels : []).filter((c: any) => c.is_member).map((c: any) => ({ id: String(c.id), name: String(c.name) }));
      return json({ channels });
    }
    if (action === "disconnect") {
      const connectionId = String(body.connection_id ?? "");
      const workspaceId = String(body.workspace_id ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(connectionId)) return json({ error: "A valid connection ID is required." }, 400);
      let rows;
      if (workspaceId) {
        const membership = await rest("workspace_members?select=workspace_id,role&workspace_id=eq." + encodeURIComponent(workspaceId) + "&user_id=eq." + encodeURIComponent(user.id) + "&limit=1");
        const member = Array.isArray(membership) ? membership[0] : null;
        if (!member) return json({ error: "You are not a member of this workspace." }, 403);
        rows = await rest("provider_connections?select=id,provider,owner_id&workspace_id=eq." + encodeURIComponent(workspaceId) + "&id=eq." + encodeURIComponent(connectionId) + "&limit=1");
        const found = Array.isArray(rows) ? rows[0] : null;
        if (!found) return json({ error: "Connection not found." }, 404);
        const mayDisconnect = member.role === "owner" || member.role === "admin" || found.owner_id === user.id;
        if (!mayDisconnect) return json({ error: "Only a workspace owner, an admin, or the member who connected this provider can disconnect it." }, 403);
      } else {
        rows = await rest("provider_connections?select=id,provider&owner_id=eq." + encodeURIComponent(user.id) + "&id=eq." + encodeURIComponent(connectionId) + "&limit=1");
      }
      const connection = Array.isArray(rows) ? rows[0] : null;
      if (!connection) return json({ error: "Connection not found." }, 404);
      await rest("provider_credentials?connection_id=eq." + encodeURIComponent(connectionId), { method: "DELETE" });
      await rest("provider_connections?id=eq." + encodeURIComponent(connectionId), { method: "DELETE" });
      return json({ ok: true });
    }
    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed.";
    return json({ error: message }, message.includes("Sign in") || message.includes("session") ? 401 : 400);
  }
});
