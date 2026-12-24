// VORZALUNE CONNECT — honest prototype interactions; no simulated monitoring data.
const rows=document.getElementById("integrationRows");
const activityList=document.getElementById("activityList");
const modal=document.getElementById("modalBackdrop");
const form=document.getElementById("integrationForm");
const toast=document.getElementById("toast");
let toastTimer;
let modalReturnFocus=null;
function renderEmptyState(){
  rows.innerHTML="<tr class='empty-row'><td colspan='6' class='table-empty-cell'>No integrations saved yet. Sign in and add your first connector.</td></tr>";
  activityList.innerHTML="<div class='activity-item'><span class='activity-icon'>i</span><div class='activity-copy'><b>No events recorded yet</b><p>Sign in to view activity recorded in your workspace.</p></div></div>";
  document.getElementById("metricTotal").textContent="00";
  document.getElementById("metricHealthy").textContent="00";
  document.getElementById("metricAlerts").textContent="00";
}
function showToast(message){toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2800);}
function openModal(){modalReturnFocus=document.activeElement;modal.classList.remove("hidden");setTimeout(()=>document.getElementById("integrationName").focus(),50);}
function closeModal(){if(modal.classList.contains("hidden"))return;modal.classList.add("hidden");form.reset();document.getElementById("integrationId").value="";document.getElementById("modalTitle").textContent="Add integration";document.querySelector("#integrationForm button[type=submit]").textContent="Save integration";if(modalReturnFocus&&typeof modalReturnFocus.focus==="function")modalReturnFocus.focus();modalReturnFocus=null;}
function showPage(page){
  const overview=page==="overview";
  document.getElementById("overviewPage").classList.toggle("hidden",!overview);
  document.getElementById("genericPage").classList.toggle("hidden",overview);
  document.querySelectorAll(".nav-link").forEach(link=>{const current=link.getAttribute("data-page")===String(page);link.classList.toggle("active",current);if(current)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");});
  const titles={guide:["User guide","Learn how to use the current VORZALUNE CONNECT prototype."],integrations:["Integrations","Manage your saved connector records."],tests:["API Tests","Review recorded test history. New endpoint checks are paused pending secure outbound transport."],security:["Security review","Review integration configuration and setup risks."],events:["Events","Review events recorded in your workspace."],alerts:["Alerts","Review open and resolved monitoring alerts."],permissions:["Permissions","Review access scope, data classification, risk, expiry, and approval status."],schema:["Schema Lab","Validate sample JSON responses against a JSON Schema locally in this browser."],audit:["Audit log","Review audit records available to your account."],connections:["External connections","Review supported provider connection readiness and OAuth requirements."],notifications:["Notifications","Manage alert preferences and review in-app notification delivery."],plans:["Plans & billing","Review workspace tiers and subscription readiness."],launch:["Security & launch","Track the remaining production-readiness requirements."]};
  const info=titles[page]||titles.integrations;
  document.getElementById("genericTitle").textContent=info[0];
  nxSyncTitleIcon(page);
  document.getElementById("genericAddBtn").classList.toggle("hidden",page==="alerts"||page==="security"||page==="schema"||["connections","notifications","plans","launch"].includes(page));
  document.getElementById("genericSubtitle").textContent=info[1];
  document.getElementById("breadcrumbCurrent").textContent=overview?"Overview":info[0];
  document.getElementById("sidebar").classList.remove("open");document.getElementById("mobileMenu").setAttribute("aria-expanded","false");
  if(!overview&&["guide","connections","notifications","plans","launch"].includes(page)){renderBusinessPage(page);}
  else if(!overview&&window.nxRenderDataPage)window.nxRenderDataPage(page);
}
document.querySelectorAll(".nav-link").forEach(link=>link.addEventListener("click",event=>{event.preventDefault();showPage(link.dataset.page);}));
document.addEventListener("click",event=>{const button=event.target.closest("[data-go]");if(button){event.preventDefault();showPage(button.dataset.go);}});
document.getElementById("addIntegrationBtn").addEventListener("click",openModal);
document.getElementById("refreshDashboardBtn").addEventListener("click",async()=>{const button=document.getElementById("refreshDashboardBtn");button.disabled=true;button.textContent="Refreshing…";try{if(window.nxRefreshDashboard)await window.nxRefreshDashboard();showToast("Dashboard data refreshed.");}catch(error){nxDevError("Dashboard refresh failed.",error);showToast(nxFriendlyError(error,"Refresh failed."));}finally{button.disabled=false;button.textContent="↻ Refresh data";}});
document.getElementById("genericAddBtn").addEventListener("click",openModal);
document.getElementById("closeModal").addEventListener("click",closeModal);
document.getElementById("cancelModal").addEventListener("click",closeModal);
modal.addEventListener("click",event=>{if(event.target===modal)closeModal();});
document.addEventListener("keydown",event=>{if(!modal.classList.contains("hidden")&&event.key==="Tab"){const focusable=[...modal.querySelectorAll("button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex=\"-1\"])")].filter(el=>el.offsetParent!==null);if(focusable.length){const first=focusable[0],last=focusable[focusable.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}}if(event.key==="Escape"){closeModal();const sidebar=document.getElementById("sidebar");sidebar.classList.remove("open");document.getElementById("mobileMenu").setAttribute("aria-expanded","false");}});
form.addEventListener("submit",event=>{event.preventDefault();showToast("Sign in to save an integration.");document.getElementById("nxAuthBackdrop").classList.add("open");});
document.getElementById("dismissBanner").addEventListener("click",()=>{try{localStorage.setItem("nx_monitor_banner_dismissed","1");}catch(e){/* Storage blocked; the banner is hidden for this page view only. */}document.querySelector(".demo-banner").classList.add("hidden");});
document.getElementById("mobileMenu").addEventListener("click",()=>{const sidebar=document.getElementById("sidebar");const button=document.getElementById("mobileMenu");const open=sidebar.classList.toggle("open");button.setAttribute("aria-expanded",String(open));});
document.addEventListener("click",event=>{const sidebar=document.getElementById("sidebar");const button=document.getElementById("mobileMenu");if(window.matchMedia("(max-width: 700px)").matches&&sidebar.classList.contains("open")&&!sidebar.contains(event.target)&&!button.contains(event.target)){sidebar.classList.remove("open");button.setAttribute("aria-expanded","false");}});
document.getElementById("guideLink").addEventListener("click",event=>{event.preventDefault();showPage("guide");});
renderEmptyState();
nxSyncTitleIcon("overview");
function nxSyncTitleIcon(page){
  const holder=page==="overview"?document.querySelector('[data-page-icon="overview"]'):document.getElementById("genericTitleIcon");
  if(!holder)return;
  holder.textContent="";
  const source=document.querySelector('.nav-link[data-page="'+page+'"] .nav-icon svg');
  if(source){holder.appendChild(source.cloneNode(true));return;}
  const ns="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(ns,"svg");
  svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");
  svg.setAttribute("stroke-width","1.8");svg.setAttribute("stroke-linecap","round");svg.setAttribute("stroke-linejoin","round");
  ["M4 19.5A2.5 2.5 0 0 1 6.5 17H20","M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"].forEach(d=>{const path=document.createElementNS(ns,"path");path.setAttribute("d",d);svg.appendChild(path);});
  holder.appendChild(svg);
}


async function nxWorkspaceRest(path, options = {}) {
  if (!nxSession?.access_token) throw new Error("Sign in to manage workspace settings.");
  await nxFresh();
  const response = await fetch(NX_URL + "/rest/v1/" + path, {
    ...options,
    headers: { ...nxHeaders(nxSession.access_token), ...(options.headers || {}) },
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error(nxApiError(response, data, "Workspace request failed."));
  return data;
}
async function nxInvokeEdge(name, body) {
  if (!nxSession?.access_token) throw new Error("Sign in to continue.");
  await nxFresh();
  const response = await fetch(NX_URL + "/functions/v1/" + name, {
    method: "POST",
    headers: nxHeaders(nxSession.access_token),
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(nxApiError(response, data, "Secure service request failed."));
  return data;
}
async function nxRenderConnections(host) {
  const grid = host.querySelector("#nxProviderGrid");
  if (!grid) return;
  if (!nxSession?.access_token) {
    grid.innerHTML = "<div class='nx-launch-note'><b>Sign in required</b><p>Connect external services from an authenticated workspace account.</p><button class='primary-button' type='button' id='nxConnectionsSignIn'>Sign in</button></div>";
    grid.querySelector("#nxConnectionsSignIn")?.addEventListener("click", () => document.getElementById("nxSignIn").click());
    return;
  }
  grid.innerHTML = "<div class='nx-launch-note'>Loading provider configuration and saved connections…</div>";
  try {
    const [status, connections] = await Promise.all([
      nxInvokeEdge("provider-oauth", { action: "status" }),
      nxWorkspaceRest("provider_connections?select=id,provider,display_name,status,scopes,connected_at&workspace_id=eq." + encodeURIComponent(window.nxGetWorkspaceId?.() || "") + "&order=connected_at.desc"),
    ]);
    const configMap = Object.fromEntries((status.providers || []).map(item => [item.provider, item]));
    const connectionMap = Object.fromEntries((Array.isArray(connections) ? connections : []).map(item => [item.provider, item]));
    const providers = [
      { id: "slack", name: "Slack", category: "Notifications", description: "Connect a workspace to receive monitoring alerts in a channel.", scopes: "chat:write · channels:read · groups:read" },
      { id: "hubspot", name: "HubSpot", category: "CRM", description: "Authorize read access to CRM contacts and companies.", scopes: "crm.objects.contacts.read · crm.objects.companies.read" },
      { id: "salesforce", name: "Salesforce", category: "CRM", description: "Authorize API and refresh-token access for an organization.", scopes: "api · refresh_token" },
    ];
    grid.innerHTML = "<div class='nx-provider-grid'>" + providers.map(provider => {
      const config = configMap[provider.id] || { configured: false, missing: [] };
      const connection = connectionMap[provider.id];
      const connected = Boolean(connection && connection.status === "connected");
      const state = connected ? "Connected" : config.configured ? "Ready to connect" : "Owner setup required";
      const action = connected
        ? "<button class='secondary-button' type='button' data-nx-disconnect='" + nxEscape(connection.id) + "'>Disconnect</button>"
        : "<button class='primary-button' type='button' data-nx-connect='" + provider.id + "'" + (config.configured ? "" : " disabled") + ">Connect " + provider.name + "</button>";
      const detail = connected
        ? nxEscape(connection.display_name || provider.name) + " · Connected " + nxEscape(new Date(connection.connected_at).toLocaleDateString())
        : config.configured ? "OAuth app configured on the server." : "Missing server settings: " + nxEscape((config.missing || []).join(", "));
      return "<article class='nx-provider-card'><div class='nx-provider-icon'>" + provider.name.slice(0, 1) + "</div><div><h3>" + provider.name + "</h3><span>" + provider.category + "</span></div><p>" + provider.description + "</p><small class='nx-status-pill'>" + state + "</small><p class='nx-provider-detail'>" + detail + "</p><small class='nx-provider-scopes'>Requested access: " + provider.scopes + "</small><div class='nx-provider-actions'>" + action + "</div></article>";
    }).join("") + "</div><div class='nx-launch-note'><b>OAuth callback URL</b><p id='nxOAuthCallback'>" + nxEscape(status.callback_url) + "</p><p>Provider app credentials and the encryption key stay on the server. Never paste provider secrets into this website or chat. Only an authorized project owner should configure them in Supabase.</p><p id='nxConnectionFeedback' role='status' aria-live='polite'></p></div>";
    grid.querySelectorAll("[data-nx-connect]").forEach(button => button.addEventListener("click", async () => {
      button.disabled = true;
      const feedback = grid.querySelector("#nxConnectionFeedback");
      if (feedback) feedback.textContent = "Starting secure authorization…";
      try {
        const provider = button.dataset.nxConnect;
        const result = await nxInvokeEdge("provider-oauth", { action: "start", provider, workspace_id: window.nxGetWorkspaceId?.() || null });
        let authorizationUrl;
        try { authorizationUrl = new URL(result.redirect_url); } catch { throw new Error("The provider did not return a valid authorization URL."); }
        const allowed = {
          slack: { hosts: ["slack.com"], path: "/oauth/v2/authorize" },
          hubspot: { hosts: ["app.hubspot.com"], path: "/oauth/authorize" },
          salesforce: { hosts: ["login.salesforce.com", "test.salesforce.com"], path: "/services/oauth2/authorize" },
        }[provider];
        if (!allowed || authorizationUrl.protocol !== "https:" || authorizationUrl.username || authorizationUrl.password ||
            !allowed.hosts.includes(authorizationUrl.hostname) || (authorizationUrl.port && authorizationUrl.port !== "443") || authorizationUrl.pathname !== allowed.path) {
          throw new Error("The authorization URL did not match the selected provider's secure allowlist.");
        }
        window.location.assign(authorizationUrl.toString());
      } catch (error) {
        nxDevError("Could not start provider authorization.", error);
        if (feedback) feedback.textContent = nxFriendlyError(error, "Could not start provider authorization.");
        button.disabled = false;
      }
    }));
    grid.querySelectorAll("[data-nx-disconnect]").forEach(button => button.addEventListener("click", async () => {
      button.disabled = true;
      const feedback = grid.querySelector("#nxConnectionFeedback");
      try {
        await nxInvokeEdge("provider-oauth", { action: "disconnect", connection_id: button.dataset.nxDisconnect, workspace_id: window.nxGetWorkspaceId?.() || null });
        await nxRenderConnections(host);
        showToast("Provider connection removed.");
      } catch (error) {
        nxDevError("Could not disconnect provider.", error);
        if (feedback) feedback.textContent = nxFriendlyError(error, "Could not disconnect provider.");
        button.disabled = false;
      }
    }));
    const query = new URLSearchParams(window.location.search);
    if (query.get("connection") === "success") showToast((query.get("provider") || "Provider") + " connected successfully.");
    if (query.get("connection") === "error") {
      const feedback = grid.querySelector("#nxConnectionFeedback");
      if (feedback) feedback.textContent = "Provider authorization did not complete (" + (query.get("reason") || "unknown error") + ").";
    }
  } catch (error) {
    nxDevError("Could not load provider status.", error);
    grid.innerHTML = "<div class='nx-launch-note'><b>Could not load provider status</b><p>" + nxEscape(nxFriendlyError(error, "Please sign in again and retry.")) + "</p></div>";
  }
}
async function nxRenderNotifications(host) {
  const panel = host.querySelector("#nxNotificationWorkspace");
  if (!panel) return;
  if (!nxSession?.access_token) {
    panel.innerHTML = "<div class='nx-launch-note'><b>Sign in required</b><p>Notification preferences and delivery history belong to your workspace account.</p><button class='primary-button' type='button' id='nxNotificationsSignIn'>Sign in</button></div>";
    panel.querySelector("#nxNotificationsSignIn")?.addEventListener("click", () => document.getElementById("nxSignIn").click());
    return;
  }
  panel.innerHTML = "<div class='nx-launch-note'>Loading workspace notification settings…</div>";
  try {
    const [preferenceRows, connections, deliveries] = await Promise.all([
      nxWorkspaceRest("notification_preferences?select=owner_id,email_enabled,email_address,slack_enabled,slack_channel_id,critical_only&limit=1"),
      nxWorkspaceRest("provider_connections?select=id,provider,display_name,status&workspace_id=eq." + encodeURIComponent(window.nxGetWorkspaceId?.() || "") + "&provider=eq.slack&status=eq.connected&limit=1"),
      nxWorkspaceRest("notification_deliveries?select=channel,event_type,status,attempts,last_error,sent_at,created_at&workspace_id=eq." + encodeURIComponent(window.nxGetWorkspaceId?.() || "") + "&order=created_at.desc&limit=20"),
    ]);
    const prefs = (Array.isArray(preferenceRows) && preferenceRows[0]) || {};
    const slackConnected = Array.isArray(connections) && connections.length > 0;
    let channels = [];
    let channelError = "";
    if (slackConnected) {
      try { channels = (await nxInvokeEdge("provider-oauth", { action: "channels", workspace_id: window.nxGetWorkspaceId?.() || null })).channels || []; }
      catch (error) { nxDevError("Slack channels could not be loaded.", error); channelError = nxFriendlyError(error, "Slack channels could not be loaded."); }
    }
    const channelOptions = channels.map(channel => "<option value='" + nxEscape(channel.id) + "'" + (prefs.slack_channel_id === channel.id ? " selected" : "") + ">#" + nxEscape(channel.name) + "</option>").join("");
    panel.innerHTML =
      "<form id='nxNotificationForm' class='nx-notification-form'>" +
        "<div class='nx-launch-intro'><b>Outbound alert channels</b><p>Choose where new monitoring alerts and recoveries should be delivered. Preferences are saved to your signed-in workspace.</p></div>" +
        "<label class='nx-setting-row'><span><b>Email notifications</b><small>Send alert updates only to the verified email on this workspace account after the project owner configures the Resend delivery service.</small></span><input id='nxEmailEnabled' type='checkbox' " + (prefs.email_enabled ? "checked" : "") + "></label>" +
        "<label class='nx-field-label' for='nxNotificationEmail'>Verified account email</label><input class='nx-notification-input' id='nxNotificationEmail' type='email' maxlength='254' autocomplete='email' value='" + nxEscape(nxSession.user.email || prefs.email_address || "") + "' readonly aria-readonly='true'>" +
        "<label class='nx-setting-row'><span><b>Slack notifications</b><small>" + (slackConnected ? "Send alerts to a channel in the connected Slack workspace." : "Connect Slack in External connections before enabling this channel.") + "</small></span><input id='nxSlackEnabled' type='checkbox' " + (prefs.slack_enabled ? "checked" : "") + (slackConnected ? "" : " disabled") + "></label>" +
        "<label class='nx-field-label' for='nxSlackChannel'>Slack channel</label><select class='nx-notification-input' id='nxSlackChannel' " + (slackConnected ? "" : "disabled") + ">" +
          "<option value=''>Select a channel</option>" + channelOptions +
        "</select>" +
        (channelError ? "<p class='nx-inline-error' role='status'>" + nxEscape(channelError) + "</p>" : "") +
        (!slackConnected ? "<p class='nx-inline-hint'><a href='#connections' data-go='connections'>Connect a Slack workspace</a> to choose a channel.</p>" : "<p class='nx-inline-hint'>The VORZALUNE bot must be a member of the selected channel.</p>") +
        "<label class='nx-setting-row'><span><b>Critical alerts only</b><small>When enabled, warning-level alerts are not sent to external channels.</small></span><input id='nxCriticalOnly' type='checkbox' " + (prefs.critical_only !== false ? "checked" : "") + "></label>" +
        "<div class='nx-notification-actions'><button class='primary-button' type='submit'>Save notification settings</button><button class='secondary-button' type='button' id='nxSendTestNotification'>Send test notification</button></div>" +
        "<p id='nxNotificationFeedback' class='nx-launch-note' role='status' aria-live='polite'>Email delivery also requires the project owner to configure a verified sender and Resend API key on the server. No credentials are entered here.</p>" +
      "</form>" +
      "<section class='nx-notification-history'><div class='nx-launch-intro'><b>Recent delivery history</b><p>Only actual delivery attempts are listed. No test or alert messages are fabricated.</p></div>" +
      ((Array.isArray(deliveries) && deliveries.length) ? "<div class='table-wrap'><table><thead><tr><th>CHANNEL</th><th>EVENT</th><th>STATUS</th><th>ATTEMPTS</th><th>TIME</th></tr></thead><tbody>" + deliveries.map(item => "<tr><td>" + nxEscape(item.channel) + "</td><td>" + nxEscape(item.event_type) + "</td><td>" + nxEscape(item.status) + (item.last_error ? "<small class='nx-delivery-error'>" + nxEscape(item.last_error) + "</small>" : "") + "</td><td>" + Number(item.attempts || 0) + "</td><td>" + nxEscape(item.sent_at ? new Date(item.sent_at).toLocaleString() : new Date(item.created_at).toLocaleString()) + "</td></tr>").join("") + "</tbody></table></div>" : "<div class='nx-billing-empty'><b>No outbound deliveries yet</b><p>Delivery attempts will appear after a real alert or a test notification.</p></div>") +
      "</section>" +
      "<div class='nx-launch-note'><b>Webhook delivery</b><p>Custom webhook destinations are not enabled. VORZALUNE will not send requests to arbitrary URLs until signed delivery, destination validation, and abuse controls are implemented.</p></div>";
    const form = panel.querySelector("#nxNotificationForm");
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const feedback = panel.querySelector("#nxNotificationFeedback");
      const submit = form.querySelector("button[type=submit]");
      submit.disabled = true;
      try {
        const emailEnabled = panel.querySelector("#nxEmailEnabled").checked;
        const emailAddress = panel.querySelector("#nxNotificationEmail").value.trim();
        if (emailEnabled && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) throw new Error("Enter a valid notification email address.");
        const slackEnabled = panel.querySelector("#nxSlackEnabled").checked;
        const slackChannel = panel.querySelector("#nxSlackChannel").value;
        if (slackEnabled && (!slackConnected || !slackChannel)) throw new Error("Connect Slack and select a channel before enabling Slack notifications.");
        await nxWorkspaceRest("notification_preferences?on_conflict=owner_id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({
            owner_id: nxSession.user.id, email_enabled: emailEnabled,
            email_address: emailAddress || null, slack_enabled: slackEnabled,
            slack_channel_id: slackChannel || null,
            critical_only: panel.querySelector("#nxCriticalOnly").checked,
            updated_at: new Date().toISOString(),
          }),
        });
        if (feedback) feedback.textContent = "Notification preferences saved to your workspace. Delivery still depends on the server-side provider configuration shown above.";
        showToast("Notification settings saved.");
      } catch (error) {
        nxDevError("Could not save notification settings.", error);
        if (feedback) feedback.textContent = nxFriendlyError(error, "Could not save notification settings.");
      } finally { submit.disabled = false; }
    });
    panel.querySelector("#nxSendTestNotification").addEventListener("click", async event => {
      const button = event.currentTarget;
      const feedback = panel.querySelector("#nxNotificationFeedback");
      button.disabled = true;
      try {
        const result = await nxInvokeEdge("notification-dispatch", { action: "test" });
        const summary = (result.results || []).map(item => item.channel + ": " + item.status + " (" + item.attempts + " attempts)").join(" · ");
        if (feedback) feedback.textContent = summary || "No outbound channels were available.";
        showToast("Test notification request completed.");
      } catch (error) {
        nxDevError("Test notification failed.", error);
        if (feedback) feedback.textContent = nxFriendlyError(error, "Test notification failed.");
      } finally { button.disabled = false; }
    });
  } catch (error) {
    nxDevError("Could not load notification settings.", error);
    panel.innerHTML = "<div class='nx-launch-note'><b>Could not load notification settings</b><p>" + nxEscape(nxFriendlyError(error, "Please sign in again and retry.")) + "</p></div>";
  }
}

function renderBusinessPage(page){
 const host=document.getElementById("genericContent");if(!host)return;
 if(page==="guide"){
  host.innerHTML="<div class='nx-launch-intro'><b>Welcome to VORZALUNE CONNECT</b><p>This workspace stores integration records and monitors public HTTPS health endpoints. It is an early-stage prototype, not a fully connected third-party integration platform.</p></div><div class='nx-settings-list'><article class='nx-provider-card'><h3>1. Create an account</h3><p>Use Sign in, choose Create account, enter an email address you control, and confirm it if requested.</p></article><article class='nx-provider-card'><h3>2. Add an integration</h3><p>Choose Add integration, enter a service name, and optionally provide a public HTTPS health endpoint that you own or are authorized to monitor. Never enter passwords, API keys, or private URLs.</p></article><article class='nx-provider-card'><h3>3. Scheduled monitoring status</h3><p>Automatic endpoint checks are paused until a DNS-pinned outbound proxy is deployed and verified. Saved monitoring preferences do not mean scheduled checks are running.</p></article><article class='nx-provider-card'><h3>4. Review existing results</h3><p>Use Integrations, API Tests, Events, and Alerts to review saved records and previously recorded results. New endpoint checks and scheduled alerts remain unavailable while secure outbound transport is not configured.</p></article><article class='nx-provider-card'><h3>5. Understand current limits</h3><p>Slack, HubSpot, and Salesforce OAuth flows plus email/Slack notification delivery are implemented in the backend, but require authorized project-owner secrets and real provider testing. Custom webhooks and payment checkout are not available. Permission mappings are governance notes, not permissions enforced at third-party services. The Security Review page is not a penetration test.</p></article></div><div class='nx-launch-note'><b>More documentation</b><p><a href='docs/USER_GUIDE.md' target='_blank' rel='noopener'>Open the full user guide</a> · <a href='docs/RELEASE_TEST_CHECKLIST.md' target='_blank' rel='noopener'>Open the release test checklist</a> · <a href='docs/PRODUCTION_READINESS.md' target='_blank' rel='noopener'>Open production readiness plan</a></p></div>";
  return;
 }
 if(page==="connections"){
  host.innerHTML="<div class='nx-launch-intro'><b>Provider connection centre</b><p>Connect supported CRM and collaboration services using server-side OAuth. Provider tokens are encrypted on the server and are never returned to the browser.</p></div><div id='nxProviderGrid'><div class='nx-launch-note'>Loading provider setup…</div></div>";
  nxRenderConnections(host);
  return;
 }
 if(page==="notifications"){
  host.innerHTML="<div class='nx-launch-intro'><b>External notification centre</b><p>Configure email and Slack alert delivery. Notification preferences and actual delivery attempts are stored with your workspace account.</p></div><div id='nxNotificationWorkspace'><div class='nx-launch-note'>Loading notification settings…</div></div>";
  nxRenderNotifications(host);
  return;
 }
 if(page==="plans"){
  const plans=[
   {id:"free",name:"Free",label:"Current prototype tier",price:"$0",summary:"Explore the core workspace.",features:["Core dashboard and integrations","Manual API checks","Schema Lab","In-app alert history"],state:"Prototype access"},
   {id:"pro",name:"Pro",label:"Planned tier",price:"Price to be set",summary:"For teams operating more connectors.",features:["Higher monitoring capacity","Expanded API test workflows","External notification delivery","Advanced audit and governance"],state:"Not available yet"},
   {id:"team",name:"Team",label:"Planned tier",price:"Price to be set",summary:"For organizations with shared ownership.",features:["Shared team workspaces","Role-based team administration","Shared audit history","Organization-level controls"],state:"Not available yet"}
  ];
  let preview="free";
  try{const saved=localStorage.getItem("nx_billing_plan_preview");if(plans.some(plan=>plan.id===saved))preview=saved;}catch(error){/* Storage blocked; keep the default preview. */}
  const featureRows=[
   ["Core dashboard","Included","Included","Included"],
   ["Manual integrations","Included","Included","Included"],
   ["Scheduled monitoring","Paused · secure egress required","Expanded capacity planned","Team capacity planned"],
   ["API test workflows","Basic","Expanded","Expanded"],
   ["External notifications","Not connected","Planned","Planned"],
   ["Team administration","Not available","Not available","Planned"],
   ["Billing and invoices","Not connected","Not connected","Not connected"]
  ];
  host.innerHTML="<div class='nx-billing-overview'>"+
   "<div class='nx-billing-current'><div><span class='nx-billing-kicker'>CURRENT WORKSPACE TIER</span><h2>Free <span class='nx-status-pill'>Prototype</span></h2><p>Your workspace is not on a paid subscription. No recurring charge is active.</p></div><div class='nx-billing-current-value'><strong>$0</strong><span>Current amount</span></div></div>"+
   "<div class='nx-billing-stat-grid'><article><span>Subscription status</span><b>Free · no paid subscription</b></article><article><span>Payment provider</span><b>Not connected</b></article><article><span>Payment method</span><b>None stored</b></article><article><span>Next billing date</span><b>Not applicable</b></article></div>"+
   "<section class='nx-billing-section'><div class='nx-billing-section-head'><div><span class='nx-billing-kicker'>PLAN CATALOG</span><h3>Compare workspace plans</h3><p>Only the Free prototype tier is available. Pro and Team are future product plans; prices and commercial terms have not been set.</p></div></div><div class='nx-billing-plan-grid'>"+
   plans.map(plan=>"<article class='nx-billing-plan "+(plan.id==="pro"?"is-featured ":"")+(preview===plan.id?"is-preview":"")+"'><div class='nx-billing-plan-top'><span class='nx-status-pill'>"+nxEscape(plan.label)+"</span>"+(preview===plan.id?"<span class='nx-billing-selected'>Preview selected</span>":"")+"</div><h4>"+nxEscape(plan.name)+"</h4><div class='nx-billing-price'>"+nxEscape(plan.price)+"</div><p>"+nxEscape(plan.summary)+"</p><ul>"+plan.features.map(feature=>"<li>"+nxEscape(feature)+"</li>").join("")+"</ul><div class='nx-billing-plan-foot'><span>"+nxEscape(plan.state)+"</span><button type='button' class='secondary-button' data-plan-preview='"+plan.id+"' aria-pressed='"+(preview===plan.id?"true":"false")+"'>"+(preview===plan.id?"Selected for preview":"Preview plan")+"</button></div></article>").join("")+
   "</div><p class='nx-billing-feedback' id='nxBillingFeedback' role='status' aria-live='polite'>Plan preview only. Selecting a plan does not activate a subscription or charge an account.</p></section>"+
   "<section class='nx-billing-section'><div class='nx-billing-section-head'><div><span class='nx-billing-kicker'>PLAN COMPARISON</span><h3>Feature overview</h3></div></div><div class='table-wrap nx-billing-table-wrap'><table class='nx-billing-table'><thead><tr><th>FEATURE</th><th>FREE</th><th>PRO</th><th>TEAM</th></tr></thead><tbody>"+featureRows.map(row=>"<tr>"+row.map((cell,index)=>"<td>"+(index===0?"<b>"+nxEscape(cell)+"</b>":nxEscape(cell))+"</td>").join("")+"</tr>").join("")+"</tbody></table></div></section>"+
   "<section class='nx-billing-section'><div class='nx-billing-section-head'><div><span class='nx-billing-kicker'>BILLING HISTORY</span><h3>Invoices</h3><p>Invoices will appear here only after a real, verified billing transaction exists.</p></div></div><div class='nx-billing-empty'><span class='nx-billing-empty-icon'>▤</span><b>No invoices yet</b><p>There are no paid transactions or invoices associated with this prototype workspace.</p></div></section>"+
   "<section class='nx-billing-section'><div class='nx-billing-section-head'><div><span class='nx-billing-kicker'>PAYMENT CONFIGURATION</span><h3>Payment methods and checkout</h3><p>Payment collection is disabled. This page does not request or store card numbers, bank details, billing addresses, or payment credentials.</p></div></div><div class='nx-billing-locked'><span class='nx-billing-lock'>⌑</span><div><b>Checkout is not configured</b><p>A payment provider, verified business account, server-side checkout session, signed webhooks, refunds, cancellations, and tax settings must be configured and tested by an authorized adult business owner before accepting payments.</p></div><span class='nx-status-pill'>Disabled</span></div></section>"+
   "<div class='nx-billing-disclaimer'><b>Prototype notice</b><p>Plan previews are saved on this device only. They are not subscriptions, purchases, trials, invoices, or proof of payment. No money is collected and no payment processor is contacted.</p></div></div>";
  host.querySelectorAll("[data-plan-preview]").forEach(button=>button.addEventListener("click",()=>{
   const selected=button.dataset.planPreview;
   if(!plans.some(plan=>plan.id===selected))return;
   try{localStorage.setItem("nx_billing_plan_preview",selected);}catch(error){/* Storage blocked; the preview selection lasts for this page view only. */}
   host.querySelectorAll(".nx-billing-plan").forEach(card=>card.classList.toggle("is-preview",card.querySelector("[data-plan-preview]")?.dataset.planPreview===selected));
   host.querySelectorAll("[data-plan-preview]").forEach(control=>{const active=control.dataset.planPreview===selected;control.textContent=active?"Selected for preview":"Preview plan";control.setAttribute("aria-pressed",active?"true":"false");const badge=control.closest(".nx-billing-plan")?.querySelector(".nx-billing-selected");if(active&&!badge){const tag=document.createElement("span");tag.className="nx-billing-selected";tag.textContent="Preview selected";control.closest(".nx-billing-plan").querySelector(".nx-billing-plan-top").appendChild(tag);}else if(!active&&badge)badge.remove();});
   const feedback=host.querySelector("#nxBillingFeedback");if(feedback)feedback.textContent=selected==="free"?"Free plan preview selected. No subscription or charge is created.":selected.toUpperCase()+" plan preview selected. This is not an active subscription; pricing and checkout are not configured.";
  }));
  return;
 }
 if(page==="launch"){
  const checks=[["auth","Authentication and recovery flow tested on the final domain"],["oauth","At least one real provider OAuth integration implemented and security-reviewed"],["delivery","Email/webhook delivery provider configured and tested"],["rls","RLS and database security review completed"],["password","Enable Supabase leaked-password protection"],["extension","Review pg_net extension schema finding without breaking cron"],["monitor","Test scheduled monitoring with a real, owned HTTPS health endpoint"],["backup","Backups, recovery procedure, and incident response documented"],["privacy","Privacy policy, data retention, deletion, and consent reviewed"],["load","Load, rate-limit, and abuse tests completed"],["beta","Consenting external beta users tested and feedback documented"]];
  let done={};try{done=JSON.parse(localStorage.getItem("nx_launch_checklist")||"{}");}catch(e){/* Storage blocked or invalid JSON; start with an empty checklist. */}
  host.innerHTML="<div class='nx-launch-intro'><b>Production launch gate</b><p>These checks are intentionally not marked complete without evidence. Progress is saved locally on this device; checking an item is your own acknowledgement, not an automated security certification.</p><div class='nx-launch-progress'><strong>"+checks.filter(x=>done[x[0]]).length+" / "+checks.length+"</strong><span>items acknowledged</span></div></div><div class='nx-checklist'>"+checks.map(([id,label])=>"<label class='nx-check-row'><input type='checkbox' data-nx-check='"+id+"' "+(done[id]?"checked":"")+"><span>"+nxEscape(label)+"</span></label>").join("")+"</div><div class='nx-launch-note'><b>Current known platform findings</b><p>Supabase currently reports leaked-password protection disabled and pg_net installed in the public schema. The first needs a dashboard setting change; the second requires dependency review because scheduled monitoring uses pg_net.</p><p>Do not treat this checklist as a penetration test or production certification.</p></div>";
  host.querySelectorAll("[data-nx-check]").forEach(input=>input.addEventListener("change",()=>{done[input.dataset.nxCheck]=input.checked;try{localStorage.setItem("nx_launch_checklist",JSON.stringify(done));}catch(error){/* Storage blocked; keep checklist changes in memory. */nxDevError("Launch checklist changes remain in memory because browser storage is unavailable.",error);}const count=checks.filter(x=>done[x[0]]).length;const progress=host.querySelector(".nx-launch-progress strong");if(progress)progress.textContent=count+" / "+checks.length;}));
 }
}

const initialRoute = window.location.hash.replace(/^#/, "");
if (initialRoute && [...document.querySelectorAll(".nav-link")].some(link => link.dataset.page === initialRoute)) {
  showPage(initialRoute);
}


/* ==================== Navigation and routing ==================== */
// Navigation, hash routing, page refresh, and guide links (merged from ux.js).
(function () {
  "use strict";

  function currentPage() {
    var active = document.querySelector(".nav-link.active");
    return active ? active.getAttribute("data-page") : "overview";
  }

  function allowedPage(page) {
    if (page === "guide") return true;
    return Array.prototype.some.call(document.querySelectorAll(".nav-link"), function (link) {
      return link.getAttribute("data-page") === page;
    });
  }

  function routeFromHash() {
    var route = window.location.hash.replace(/^#/, "");
    return allowedPage(route) ? route : "overview";
  }

  // Wrap showPage to keep the URL hash in sync and support Back/Forward.
  var baseShowPage = window.showPage;
  if (typeof baseShowPage === "function") {
    window.showPage = function (page, fromHistory) {
      baseShowPage.call(this, page, fromHistory);
      var addButton = document.getElementById("genericAddBtn");
      if (addButton && page === "guide") addButton.classList.add("hidden");
      if (page === "guide") {
        var host = document.getElementById("genericContent");
        if (host) {
          Array.prototype.forEach.call(host.querySelectorAll("a[href^='docs/']"), function (link) {
            var relative = link.getAttribute("href");
            link.href = "https://github.com/rhvx13/NEXORA-CONNECT/blob/main/" + relative;
            link.target = "_blank";
            link.rel = "noopener";
          });
        }
      }
      if (!fromHistory && window.location.hash !== "#" + page) {
        try { history.pushState(null, "", "#" + page); } catch (error) { /* Some embedded browsers block pushState; routing still works. */ }
      }
    };
  }

  // After workspace data loads, refresh the page the user is looking at.
  var baseLoad = window.nxLoad;
  if (typeof baseLoad === "function") {
    window.nxLoad = async function () {
      var result = await baseLoad.apply(this, arguments);
      try {
        var signedIn = !document.getElementById("nxSignOut").classList.contains("hidden");
        var page = currentPage();
        if (signedIn && page && page !== "overview") {
          if (["guide", "connections", "notifications", "plans", "launch"].indexOf(page) !== -1) {
            if (typeof window.renderBusinessPage === "function") window.renderBusinessPage(page);
          } else if (typeof window.nxRenderDataPage === "function") {
            await window.nxRenderDataPage(page);
          }
        }
      } catch (error) {
        nxDevError("Could not refresh the open workspace page.", error);
        nxShow(nxFriendlyError(error, "Could not refresh the open page. Please try again."));
      }
      return result;
    };
  }

  window.addEventListener("popstate", function () {
    if (typeof window.showPage === "function") window.showPage(routeFromHash(), true);
  });
  window.addEventListener("hashchange", function () {
    if (typeof window.showPage === "function") window.showPage(routeFromHash(), true);
  });
})();

/* ==================== UI enhancements ==================== */
// Optional UI sounds, light motion, and empty-state illustrations (merged from polish.js).
(function () {
  "use strict";

  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------- Sound engine (Web Audio, no audio files) ---------- */
  var Sound = (function () {
    var ctx = null, master = null, enabled = true;
    try { enabled = localStorage.getItem("nx_sound") !== "off"; } catch (e) { /* Storage blocked; sounds stay enabled. */ }
    function ensure() {
      if (!enabled) return null;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.16;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) { /* Audio is optional; ignore resume failures. */ } }
      return ctx;
    }
    function tone(freq, start, dur, type, gain, slideTo) {
      var c = ensure();
      if (!c) return;
      var t0 = c.currentTime + start;
      var osc = c.createOscillator(), g = c.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.4, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    }
    var bank = {
      click: function () { tone(520, 0, 0.06, "sine", 0.32, 380); },
      nav: function () { tone(440, 0, 0.07, "sine", 0.28, 560); tone(660, 0.05, 0.09, "sine", 0.2); },
      toggle: function () { tone(880, 0, 0.045, "triangle", 0.28, 660); },
      open: function () { tone(330, 0, 0.09, "sine", 0.28, 520); tone(520, 0.07, 0.1, "sine", 0.18); },
      close: function () { tone(520, 0, 0.09, "sine", 0.26, 330); },
      success: function () { [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, i * 0.075, 0.16, "sine", 0.28); }); },
      error: function () { tone(196, 0, 0.16, "square", 0.14, 150); },
      notify: function () { tone(880, 0, 0.12, "sine", 0.26); tone(1174.66, 0.1, 0.16, "sine", 0.22); }
    };
    var last = { name: "", at: 0 };
    return {
      play: function (name) {
        if (!enabled) return;
        var now = Date.now();
        if (last.name === name && now - last.at < 120) return;
        last = { name: name, at: now };
        try { (bank[name] || bank.click)(); } catch (e) { /* Audio is optional; ignore playback failures. */ }
      },
      isEnabled: function () { return enabled; },
      setEnabled: function (v) {
        enabled = !!v;
        try { localStorage.setItem("nx_sound", enabled ? "on" : "off"); } catch (e) { /* Storage blocked; the sound choice lasts for this page view. */ }
        if (enabled) ensure();
      }
    };
  })();

  /* ---------- Sound toggle button ---------- */
  var soundBtn = document.getElementById("nxSoundToggle");
  function syncSoundBtn() {
    if (!soundBtn) return;
    var on = Sound.isEnabled();
    soundBtn.classList.toggle("is-muted", !on);
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.setAttribute("title", on ? "Sounds on" : "Sounds off");
    soundBtn.setAttribute("aria-label", on ? "Turn sounds off" : "Turn sounds on");
  }
  if (soundBtn) {
    syncSoundBtn();
    soundBtn.addEventListener("click", function () {
      Sound.setEnabled(!Sound.isEnabled());
      syncSoundBtn();
      if (Sound.isEnabled()) Sound.play("toggle");
    });
  }

  /* ---------- Click sounds ---------- */
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("#nxSoundToggle")) return;
    var el = target.closest("button, .nav-link, [data-go], a[href^='#']");
    if (!el || el.disabled) return;
    if (el.matches("input[type='checkbox'], input[type='radio']")) { Sound.play("toggle"); return; }
    if (el.matches(".nav-link, [data-go], .brand")) { Sound.play("nav"); return; }
    if (el.matches(".workspace-switch, .monitor-setting")) { Sound.play("toggle"); return; }
    Sound.play("click");
  }, true);

  document.addEventListener("change", function (event) {
    var t = event.target;
    if (t instanceof Element && t.matches("input[type='checkbox'], input[type='radio'], select")) Sound.play("toggle");
  }, true);

  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.checkValidity && !form.checkValidity()) { Sound.play("error"); return; }
    Sound.play("success");
  }, true);

  /* ---------- Modal / auth dialog sounds ---------- */
  function watchClass(el, isOpen, onOpen, onClose) {
    if (!el) return;
    var was = isOpen();
    new MutationObserver(function () {
      var now = isOpen();
      if (now === was) return;
      was = now;
      if (now) onOpen(); else onClose();
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  }
  watchClass(
    document.getElementById("modalBackdrop"),
    function () { return !document.getElementById("modalBackdrop").classList.contains("hidden"); },
    function () { Sound.play("open"); },
    function () { Sound.play("close"); }
  );
  watchClass(
    document.getElementById("nxAuthBackdrop"),
    function () { return document.getElementById("nxAuthBackdrop").classList.contains("open"); },
    function () { Sound.play("open"); },
    function () { Sound.play("close"); }
  );

  /* ---------- Toast sound ---------- */
  var toastEl = document.getElementById("toast");
  if (toastEl) {
    var toastWas = false;
    new MutationObserver(function () {
      var now = toastEl.classList.contains("show");
      if (now && !toastWas) Sound.play("notify");
      toastWas = now;
    }).observe(toastEl, { attributes: true, attributeFilter: ["class"] });
  }

  /* ---------- Ripple on buttons ---------- */
  if (!reduceMotion) {
    document.addEventListener("pointerdown", function (event) {
      var target = event.target;
      if (!(target instanceof Element)) return;
      var el = target.closest(".primary-button, .secondary-button, .auth-button, .icon-button, .nav-link");
      if (!el || el.disabled) return;
      var rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var size = Math.max(rect.width, rect.height);
      var ripple = document.createElement("span");
      ripple.className = "nx-ripple";
      ripple.style.width = ripple.style.height = size + "px";
      ripple.style.left = (event.clientX - rect.left - size / 2) + "px";
      ripple.style.top = (event.clientY - rect.top - size / 2) + "px";
      el.appendChild(ripple);
      setTimeout(function () { ripple.remove(); }, 600);
    }, { passive: true });
  }

  /* ---------- Page enter animation ---------- */
  function markEnter(section) {
    if (!section || reduceMotion) return;
    section.classList.remove("nx-page-enter");
    void section.offsetWidth;
    section.classList.add("nx-page-enter");
  }
  ["overviewPage", "genericPage"].forEach(function (id) {
    var section = document.getElementById(id);
    if (!section) return;
    var wasHidden = section.classList.contains("hidden");
    new MutationObserver(function () {
      var hidden = section.classList.contains("hidden");
      if (wasHidden && !hidden) markEnter(section);
      wasHidden = hidden;
    }).observe(section, { attributes: true, attributeFilter: ["class"] });
  });
  var firstSection = document.getElementById("overviewPage");
  if (firstSection && !firstSection.classList.contains("hidden")) markEnter(firstSection);

  /* ---------- Count-up animation for metric numbers ---------- */
  function animateNumber(el, from, to) {
    if (reduceMotion) { el.textContent = String(to).padStart(2, "0"); return; }
    var start = null, dur = 480;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = Math.round(from + (to - from) * eased);
      el.textContent = String(val).padStart(2, "0");
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  ["metricTotal", "metricHealthy", "metricAlerts"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    var current = parseInt(el.textContent, 10) || 0;
    var self = false;
    new MutationObserver(function () {
      if (self) return;
      var next = parseInt(el.textContent, 10);
      if (isNaN(next)) return;
      if (next === current) return;
      var from = current;
      current = next;
      self = true;
      animateNumber(el, from, next);
      setTimeout(function () { self = false; }, 520);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });

  /* ---------- Empty-state illustrations ---------- */
  function addIllustration(host, src, beforeSelector) {
    if (!host || host.querySelector(".empty-illustration")) return;
    var img = document.createElement("img");
    img.className = "empty-illustration";
    img.src = src;
    img.alt = "";
    img.loading = "lazy";
    img.setAttribute("aria-hidden", "true");
    var anchor = beforeSelector ? host.querySelector(beforeSelector) : null;
    if (anchor && anchor.classList && anchor.classList.contains("empty-icon")) { anchor.remove(); anchor = null; img.className = "empty-illustration nx-empty-lead"; }
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(img, anchor);
    else host.insertBefore(img, host.firstChild);
  }
  function decorateEmptyStates() {
    var rows = document.getElementById("integrationRows");
    if (rows) {
      var wrap = rows.closest ? rows.closest(".table-wrap") : null;
      if (wrap) wrap.classList.toggle("is-empty", !!rows.querySelector(".empty-row"));
      var td = rows.querySelector("td[colspan]");
      if (td) addIllustration(td, "assets/empty-integrations.svg");
    }
    var activity = document.getElementById("activityList");
    if (activity) {
      var emptyItem = activity.querySelector(".activity-item");
      if (emptyItem && /No events recorded yet/.test(emptyItem.textContent) && !activity.querySelector(".activity-empty")) {
        activity.innerHTML = '<div class="activity-empty"><img class="empty-illustration" src="assets/empty-activity.svg" alt="" loading="lazy" aria-hidden="true"><b>No events recorded yet</b><p>Sign in to view activity recorded in your workspace.</p></div>';
      }
    }
    var generic = document.getElementById("genericContent");
    if (generic) {
      var empty = generic.querySelector(".empty-state");
      if (empty) addIllustration(empty, "assets/empty-activity.svg", ".empty-icon");
    }
  }
  var decorateQueued = false;
  function queueDecorate() {
    if (decorateQueued) return;
    decorateQueued = true;
    requestAnimationFrame(function () { decorateQueued = false; decorateEmptyStates(); });
  }
  ["integrationRows", "activityList", "genericContent"].forEach(function (id) {
    var host = document.getElementById(id);
    if (!host) return;
    new MutationObserver(queueDecorate).observe(host, { childList: true, subtree: true });
  });
  decorateEmptyStates();
})();
