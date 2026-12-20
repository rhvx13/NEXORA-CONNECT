// NEXORA CONNECT — Supabase Auth + persistent integrations
// The browser uses only the project's public publishable key. Never place secret/service-role keys here.
const NX_URL = "https://eedjvenirllpcwaasbjn.supabase.co";
const NX_REDIRECT_URL = "https://rhvx13.github.io/NEXORA-CONNECT/";
const NX_KEY = "sb_publishable_T3tUbLp25AUuUwWO25CbOw_iw6YDWN2";
const NX_SESSION_KEY = "nexora_auth_session_v1";
let nxSession = null;
let nxMode = "signin";
let nxAuthReturnFocus = null;
let nxRefreshPromise = null;
let nxWorkspaceId = null;
let nxWorkspaceRows = [];
window.nxGetWorkspaceId=()=>nxWorkspaceId;
function nxHeaders(token){return {apikey:NX_KEY,Authorization:"Bearer "+(token||NX_KEY),"Content-Type":"application/json"};}
function nxValidateEndpoint(value){
 const raw=String(value||"").trim();
 if(!raw)return;
 let url;
 try{url=new URL(raw);}catch{throw new Error("Enter a valid public HTTPS health endpoint.");}
 if(url.protocol!=="https:")throw new Error("Health endpoints must use HTTPS.");
 if(url.username||url.password)throw new Error("Remove embedded username or password from the endpoint URL.");
 if(url.port&&url.port!=="443")throw new Error("Use the standard HTTPS port (443).");
 const host=url.hostname.toLowerCase().replace(/^\[|\]$/g,"");
 if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal")||host.endsWith(".test")||host.endsWith(".invalid"))throw new Error("Local and reserved hostnames cannot be monitored.");
 if(host.includes(":")||/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host))throw new Error("Use a public DNS hostname instead of a literal IP address.");
 if(url.search||url.hash)throw new Error("Remove query strings and fragments; do not put secrets in endpoint URLs.");
 return url;
}
function nxShow(message){const t=document.getElementById("toast");if(!t)return;t.textContent=message;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3200);}
const NX_DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
function nxDevError(label,error){if(NX_DEV)console.error("NEXORA: "+label,error);}
function nxFriendlyError(error,fallback){const message=(error&&error.message)||"";if(error instanceof TypeError&&/fetch|network|load failed/i.test(message))return "Cannot reach the server. Check your internet connection and try again.";return message||fallback||"Something went wrong. Please try again.";}
function nxStatusMessage(status,fallback){if(status===401)return "Your session expired. Please sign in again.";if(status===403)return "You do not have permission for this action in this workspace.";if(status===429)return "Too many requests. Wait a moment and try again.";if(status>=500)return "The service is temporarily unavailable. Please try again shortly.";return fallback||("Request failed (HTTP "+status+").");}
function nxApiError(response,data,fallback){if(response.status===401&&nxSession){nxSave(null);nxUpdateUI();}const server=data&&(data.message||data.details||data.error_description||data.error||data.msg);return nxStatusMessage(response.status,server||fallback);}
function nxSave(session){if(session&&!session.expires_at&&session.expires_in)session.expires_at=Math.floor(Date.now()/1000)+Number(session.expires_in);nxSession=session;try{if(session)localStorage.setItem(NX_SESSION_KEY,JSON.stringify(session));else localStorage.removeItem(NX_SESSION_KEY);}catch(error){/* Storage can be blocked (private mode); the session stays in memory for this tab. */nxDevError("Browser storage is unavailable; the session will not persist after reload.",error);}nxUpdateUI();}
function nxUpdateUI(){const signed=!!(nxSession&&nxSession.access_token);document.getElementById("nxAuthUser").textContent=signed?(nxSession.user.email||"Signed in"):"Demo mode";document.getElementById("nxSignIn").classList.toggle("hidden",signed);document.getElementById("nxSignOut").classList.toggle("hidden",!signed);if(signed){document.querySelector(".profile-row b").textContent=nxSession.user.email||"Workspace member";document.querySelector(".profile-row small").textContent="Authenticated account";document.querySelector(".environment").innerHTML="<i></i> CONNECTED TO SUPABASE";document.querySelector(".demo-banner").classList.remove("hidden");}else{document.querySelector(".profile-row b").textContent="Nexora Studio";document.querySelector(".profile-row small").textContent="Demo administrator";document.querySelector(".environment").innerHTML="<i></i> DEMO ENVIRONMENT";}const banner=document.querySelector(".demo-banner");if(banner){let dismissed=false;try{dismissed=localStorage.getItem("nx_monitor_banner_dismissed")==="1";}catch(e){/* Storage blocked; treat the banner as not dismissed. */}banner.classList.toggle("hidden",!signed||dismissed);}}
async function nxAuth(path,body){let r;try{r=await fetch(NX_URL+"/auth/v1/"+path,{method:"POST",headers:nxHeaders(),body:JSON.stringify(body)});}catch(error){throw new Error("Cannot reach Supabase. Check your internet connection and try again.");}const d=await r.json().catch(()=>({}));if(!r.ok){const code=d.code||d.error_code||"";let message=d.msg||d.message||d.error_description||d.error||"Authentication failed";if(code==="email_not_confirmed"||message.toLowerCase().includes("email not confirmed"))message="Please confirm your email using the link sent by Supabase, then sign in.";else if(code==="invalid_credentials"||message.toLowerCase().includes("invalid login credentials"))message="Email or password is incorrect. If you have not created an account yet, choose Create account.";else if(r.status===429)message="Too many attempts. Wait a few minutes and try again.";throw new Error(message+" (HTTP "+r.status+(code?", "+code:"")+")");}return d;}
async function nxFresh(){if(!nxSession)return null;const exp=Number(nxSession.expires_at||0);if(!exp||exp*1000>=Date.now()+60000)return nxSession;if(nxRefreshPromise)return nxRefreshPromise;const refreshToken=nxSession.refresh_token;if(!refreshToken){nxSave(null);throw new Error("Your session expired. Please sign in again.");}nxRefreshPromise=(async()=>{try{const d=await nxAuth("token?grant_type=refresh_token",{refresh_token:refreshToken});if(!nxSession||nxSession.refresh_token!==refreshToken)return nxSession;if(!d.access_token||!d.refresh_token)throw new Error("Supabase returned an incomplete refreshed session.");nxSave(d);return nxSession;}catch(error){if(!nxSession||nxSession.refresh_token!==refreshToken)throw error;if(error.message&&error.message.startsWith("Cannot reach Supabase"))throw error;nxSave(null);throw new Error("Your session expired or could not be refreshed. Please sign in again.");}finally{nxRefreshPromise=null;}})();return nxRefreshPromise;}
function nxOpen(){const backdrop=document.getElementById("nxAuthBackdrop");if(!backdrop.classList.contains("open"))nxAuthReturnFocus=document.activeElement;backdrop.classList.add("open");document.getElementById("nxAuthMessage").textContent="";setTimeout(()=>{const email=document.getElementById("nxEmail"),password=document.getElementById("nxPassword");(email&&!email.disabled&&email.offsetParent!==null?email:password).focus();},0);}
function nxClose(){const backdrop=document.getElementById("nxAuthBackdrop");if(!backdrop.classList.contains("open"))return;backdrop.classList.remove("open");if(nxAuthReturnFocus&&typeof nxAuthReturnFocus.focus==="function")nxAuthReturnFocus.focus();nxAuthReturnFocus=null;}
document.addEventListener("keydown",event=>{const backdrop=document.getElementById("nxAuthBackdrop");if(!backdrop||!backdrop.classList.contains("open"))return;if(event.key==="Escape"){event.preventDefault();nxClose();return;}if(event.key!=="Tab")return;const focusable=[...backdrop.querySelectorAll("button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex=\"-1\"])")].filter(el=>el.offsetParent!==null);if(!focusable.length)return;const first=focusable[0],last=focusable[focusable.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}});
function nxSetMode(mode){nxMode=mode;const recovery=mode==="recovery";const email=document.getElementById("nxEmail");const emailLabel=document.querySelector("label[for=nxEmail]");document.getElementById("nxAuthTitle").textContent=recovery?"Set a new password":mode==="signin"?"Sign in to your workspace":"Create your workspace account";if(email){email.required=!recovery;email.disabled=recovery;email.style.display=recovery?"none":"";}if(emailLabel)emailLabel.style.display=recovery?"none":"";document.querySelector("label[for=nxPassword]").textContent=recovery?"New password":"Password";document.getElementById("nxPassword").placeholder=recovery?"Enter your new password":"At least 8 characters";document.getElementById("nxAuthSubmit").textContent=recovery?"Update password":mode==="signin"?"Sign in":"Create account";document.getElementById("nxAuthSwitch").classList.toggle("hidden",recovery);document.getElementById("nxForgotPassword").classList.toggle("hidden",recovery||mode!=="signin");document.getElementById("nxPassword").autocomplete=mode==="signin"?"current-password":"new-password";document.getElementById("nxAuthMessage").textContent="";}
async function nxLoadWorkspaceContext(){
 if(!nxSession?.access_token)return;
 await nxFresh();
 const response=await fetch(NX_URL+"/rest/v1/workspaces?select=id,name,slug&order=created_at.asc",{headers:nxHeaders(nxSession.access_token)});
 if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(nxApiError(response,error,"Workspace setup is not applied yet. Ask the project owner to apply the latest Supabase migrations."));}
 nxWorkspaceRows=await nxReadArray(response,"Workspaces");
 if(!nxWorkspaceRows.length)throw new Error("No workspace is available for this account. Apply the workspace provisioning migration.");
 let saved=null;try{saved=localStorage.getItem("nx_active_workspace");}catch(e){/* Storage blocked; fall back to the first workspace. */}
 nxWorkspaceId=nxWorkspaceRows.some(w=>w.id===saved)?saved:nxWorkspaceRows[0].id;
 try{localStorage.setItem("nx_active_workspace",nxWorkspaceId);}catch(e){/* Storage blocked; the choice lasts for this tab only. */}
 const select=document.getElementById("nxWorkspaceSelect");
 if(select){select.innerHTML=nxWorkspaceRows.map(w=>"<option value='"+nxEscape(w.id)+"'>"+nxEscape(w.name)+"</option>").join("");select.value=nxWorkspaceId;select.classList.remove("hidden");}
 document.getElementById("nxCreateWorkspace")?.classList.remove("hidden");
 const switcher=document.querySelector(".workspace-switch");
 const activeWorkspace=nxWorkspaceRows.find(w=>w.id===nxWorkspaceId);
 if(switcher&&activeWorkspace){const nameEl=switcher.querySelector("b"),planEl=switcher.querySelector("small");if(nameEl)nameEl.textContent=activeWorkspace.name;if(planEl)planEl.textContent="Your workspace";}
}
async function nxLoad(){
 if(!nxSession||!nxSession.access_token)return;
 await nxFresh();
 await nxLoadWorkspaceContext();
 const h=nxHeaders(nxSession.access_token);
 const r=await fetch(NX_URL+"/rest/v1/integrations?select=id,name,provider,status,base_url,created_at,monitor_enabled,monitor_interval_minutes,alert_after_failures,monitor_last_run_at&workspace_id=eq."+encodeURIComponent(nxWorkspaceId)+"&order=created_at.desc",{headers:h});
 if(!r.ok){const error=await r.json().catch(()=>({}));throw new Error(nxApiError(r,error,"Could not load saved integrations. Check Data API grants and RLS."));}
 const data=await nxReadArray(r,"Saved integrations");
 const since=new Date(Date.now()-7*86400000).toISOString();
 const cr=await fetch(NX_URL+"/rest/v1/integration_checks?select=integration_id,status,checked_at,latency_ms&checked_at=gte."+encodeURIComponent(since)+"&order=checked_at.desc&limit=1000",{headers:h});
 if(!cr.ok){const error=await cr.json().catch(()=>({}));throw new Error(nxApiError(cr,error,"Could not load the last 7 days of API checks."));}
 const checks=await nxReadArray(cr,"Recent API checks");
 const latest={};for(const c of checks){if(!latest[c.integration_id])latest[c.integration_id]=c;}
 const evr=await fetch(NX_URL+"/rest/v1/integration_events?select=integration_id,created_at&created_at=gte."+encodeURIComponent(since)+"&order=created_at.desc&limit=1000",{headers:h});
 if(!evr.ok){const error=await evr.json().catch(()=>({}));throw new Error(nxApiError(evr,error,"Could not load recent integration events."));}
 const eventRows=await nxReadArray(evr,"Recent integration events");
 const eventCounts={};for(const e of eventRows)eventCounts[e.integration_id]=(eventCounts[e.integration_id]||0)+1;
 const ar=await fetch(NX_URL+"/rest/v1/integration_alerts?select=id&status=eq.open",{headers:{...h,Prefer:"count=exact",Range:"0-0"}});
 if(!ar.ok){const error=await ar.json().catch(()=>({}));throw new Error(nxApiError(ar,error,"Could not load open alerts."));}
 const alertRange=ar.headers.get("content-range")||"";
 const alertCountMatch=alertRange.match(/\/(\d+)$/);
 if(!alertCountMatch||!Number.isSafeInteger(Number(alertCountMatch[1])))throw new Error("Could not verify the exact open alert count.");
 const alertCount=Number(alertCountMatch[1]);
 const body=document.getElementById("integrationRows");
 body.innerHTML=data.map(x=>{
  const c=latest[x.id],st=c?.status||"unknown";
  const label=st==="healthy"?"Operational":st==="degraded"?"Degraded":st==="down"?"Down":"Not checked";
  const cls=st==="healthy"?"ok":st==="degraded"?"warn":st==="down"?"bad":"off";
  const last=c?new Date(c.checked_at).toLocaleString()+" · "+(c.latency_ms??"—")+" ms":"Not checked";
  const action=x.base_url?"<button class='secondary-button nx-check-integration' type='button' data-check-id='"+nxEscape(x.id)+"'>Run check</button>":"<span class='status off'>Add endpoint</span>";
  const monitoring=x.monitor_enabled?"<span class='status ok'>Active · "+Number(x.monitor_interval_minutes||15)+"m</span>":"<span class='status off'>Paused</span>";
  return "<tr><td><div class='service-cell'><span class='service-logo blue'>"+nxEscape(String(x.name||"?").slice(0,1))+"</span><span>"+nxEscape(x.name)+"</span></div></td><td><span class='status "+cls+"'>"+label+"</span></td><td>"+nxEscape(last)+"</td><td>"+(eventCounts[x.id]||0)+"</td><td>"+monitoring+"</td><td>"+action+" <button class='secondary-button nx-edit-integration' type='button' data-edit-id='"+nxEscape(x.id)+"'>Edit</button> <button class='nx-delete-integration secondary-button' type='button' data-id='"+nxEscape(x.id)+"'>Delete</button></td></tr>";
 }).join("")||"<tr><td colspan='6' class='table-empty-cell is-muted'>No integrations saved yet. Add your first connector.</td></tr>";
 const setupPanel=document.querySelector(".checklist-panel");
 if(setupPanel){
  const hasIntegrations=data.length>0;
  const hasMonitoring=data.some(item=>item.monitor_enabled);
  const hasAlerts=hasMonitoring&&data.some(item=>item.monitor_enabled&&Number(item.alert_after_failures||0)>0);
  const steps=[["Workspace account","Your account is signed in",true],["Add your connectors",hasIntegrations?"At least one integration saved":"Save your first integration",hasIntegrations],["Configure monitoring",hasMonitoring?"Scheduled monitoring enabled":"Enable monitoring for an integration",hasMonitoring],["Set alert rules",hasAlerts?"Failure threshold configured":"Choose an alert threshold",hasAlerts]];
  const completed=steps.filter(step=>step[2]).length;
  const progress=setupPanel.querySelector(".progress-label");
  const track=setupPanel.querySelector(".progress-track span");
  if(progress)progress.textContent=completed+"/4";
  if(track)track.style.width=(completed/4*100)+"%";
  const heading=setupPanel.querySelector(".panel-heading p");
  if(heading)heading.textContent="Live workspace setup progress";
  setupPanel.querySelectorAll(".check-item").forEach((item,index)=>{
   const step=steps[index];if(!step)return;
   item.classList.toggle("done",step[2]);
   const marker=item.querySelector("span");
   const title=item.querySelector("b");
   const detail=item.querySelector("small");
   if(marker)marker.textContent=step[2]?"✓":String(index+1);
   if(title)title.textContent=step[0];
   if(detail)detail.textContent=step[1];
  });
 }
 document.getElementById("metricTotal").textContent=String(data.length).padStart(2,"0");
 const latestChecks=Object.values(latest);
 const healthyCount=latestChecks.filter(c=>c.status==="healthy").length;
 document.getElementById("metricHealthy").textContent=String(healthyCount).padStart(2,"0");
 document.getElementById("metricAlerts").textContent=String(alertCount).padStart(2,"0");
 const healthyFoot=document.querySelector("#metricHealthy")?.parentElement?.querySelector(".metric-foot span:last-child");
 if(healthyFoot)healthyFoot.textContent=checks.length?"Latest status from real checks":"No checks run";
 const alertFoot=document.querySelector("#metricAlerts")?.parentElement?.querySelector(".metric-foot span:last-child");
 if(alertFoot)alertFoot.textContent="In-app alerts · "+data.filter(x=>x.monitor_enabled).length+" monitor(s) enabled";
 const todayStart=new Date();todayStart.setHours(0,0,0,0);
 const todayResponse=await fetch(NX_URL+"/rest/v1/integration_events?select=id&created_at=gte."+encodeURIComponent(todayStart.toISOString()),{headers:{...h,Prefer:"count=exact",Range:"0-0"}});
 const contentRange=todayResponse.headers.get("content-range")||"";
 const todayCountMatch=contentRange.match(/\/(\d+)$/);
 const todayCount=todayCountMatch?Number(todayCountMatch[1]):null;
 const todayCountAvailable=todayResponse.ok&&Number.isSafeInteger(todayCount);
 const eventMetric=document.querySelectorAll(".metric-card")[3];
 if(eventMetric){const value=eventMetric.querySelector(".metric-value");if(value)value.textContent=todayCountAvailable?String(todayCount).padStart(2,"0"):"—";const foot=eventMetric.querySelector(".metric-foot span:last-child");if(foot)foot.textContent=todayCountAvailable?"Recorded events today":"Exact event count unavailable";}
 const panel=document.querySelector(".health-panel");
 if(panel){
  const active=data.filter(x=>x.monitor_enabled).length;
  const p=panel.querySelector(".panel-heading p");if(p)p.textContent=active?active+" scheduled monitor(s) enabled":"No scheduled monitors enabled";
  const total=checks.length,healthy=checks.filter(c=>c.status==="healthy").length;
  const percent=total?Math.round(healthy/total*100):null;
  const score=panel.querySelector(".health-score");
  if(score)score.innerHTML=percent===null?"<strong>—</strong><span class='health-change'>Not measured yet</span>":"<strong>"+percent+"<span>%</span></strong><span class='health-change'>"+healthy+" of "+total+" successful checks · 7 days</span>";
  const chart=panel.querySelector(".chart-empty");
  if(chart){
   if(!total){chart.innerHTML="No monitoring data available yet.";chart.className="chart-empty";}
   else{
    const days=[];for(let n=6;n>=0;n--){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-n);const key=d.toDateString();const rows=checks.filter(c=>new Date(c.checked_at).toDateString()===key);const good=rows.filter(c=>c.status==="healthy").length;days.push({label:d.toLocaleDateString(undefined,{weekday:"short"}),count:rows.length,rate:rows.length?Math.round(good/rows.length*100):0});}
    chart.className="nx-uptime-chart";
    chart.textContent="";
    days.forEach(d=>{
     const day=document.createElement("div");day.className="nx-uptime-day";
     day.title=d.label+": "+(d.count?d.rate+"% healthy across "+d.count+" checks":"No checks");
     const track=document.createElement("div");track.className="nx-uptime-track";
     const bar=document.createElement("span");bar.style.height=(d.count?Math.max(6,d.rate):3)+"%";
     track.appendChild(bar);
     const dayLabel=document.createElement("small");dayLabel.textContent=d.label;
     day.appendChild(track);day.appendChild(dayLabel);chart.appendChild(day);
    });
   }
  }
  const note=panel.querySelector(".chart-note");if(note)note.innerHTML="<span>"+(checks.length>=1000?"Based on the latest 1,000 recorded checks in the last 7 days; older checks may be omitted. ":"Based on recorded checks in the last 7 days. ")+"No synthetic data.</span>";
 }
 const eventR=await fetch(NX_URL+"/rest/v1/integration_events?select=event_type,message,created_at,severity&order=created_at.desc&limit=6",{headers:h});
 if(!eventR.ok){const error=await eventR.json().catch(()=>({}));throw new Error(nxApiError(eventR,error,"Could not load recent activity."));}
 const events=await nxReadArray(eventR,"Recent activity");
 const list=document.getElementById("activityList");
 list.innerHTML=events.length?events.map(e=>"<div class='activity-item'><span class='activity-icon'>"+(e.severity==="critical"?"!":e.severity==="warning"?"⚠":"✓")+"</span><div class='activity-copy'><b>"+nxEscape(e.event_type)+"</b><p>"+nxEscape(e.message)+"</p></div><span class='activity-time'>"+new Date(e.created_at).toLocaleString()+"</span></div>").join(""):"<div class='activity-item'><span class='activity-icon'>i</span><div class='activity-copy'><b>No events recorded yet</b><p>Events appear when a scheduled alert opens or resolves.</p></div></div>";
}
async function nxReadArray(response,label){let value;try{value=await response.json();}catch(error){throw new Error(label+" returned an invalid response. Please retry.");}if(!Array.isArray(value))throw new Error(label+" returned an unexpected data format. Please retry.");return value;}
function nxEscape(s){return String(s==null?"":s).replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));}
document.getElementById("nxSignIn").addEventListener("click",nxOpen);
document.getElementById("nxAuthClose").addEventListener("click",nxClose);
document.getElementById("nxAuthSwitch").addEventListener("click",()=>nxSetMode(nxMode==="signin"?"signup":"signin"));
document.getElementById("nxForgotPassword").addEventListener("click",async()=>{
 const email=document.getElementById("nxEmail").value.trim();
 const msg=document.getElementById("nxAuthMessage");
 const button=document.getElementById("nxForgotPassword");
 if(!email){msg.textContent="Enter your email address first.";document.getElementById("nxEmail").focus();return;}
 button.disabled=true;msg.textContent="Requesting password reset…";
 try{
  await nxAuth("recover?redirect_to="+encodeURIComponent(NX_REDIRECT_URL),{email});
  msg.textContent="If an account exists for this email, Supabase has sent a password recovery link. Check your inbox and spam folder.";
 }catch(error){msg.textContent=error.message||"Could not request password recovery.";}
 finally{button.disabled=false;}
});

document.getElementById("nxSignOut").addEventListener("click",async()=>{try{if(nxSession)await fetch(NX_URL+"/auth/v1/logout",{method:"POST",headers:nxHeaders(nxSession.access_token)});}catch(e){/* Sign-out still clears the local session when the network call fails. */}nxSave(null);location.reload();});
document.getElementById("nxAuthForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const email=document.getElementById("nxEmail").value.trim();
 const password=document.getElementById("nxPassword").value;
 const btn=document.getElementById("nxAuthSubmit");
 const msg=document.getElementById("nxAuthMessage");
 btn.disabled=true;msg.textContent="Please wait…";
 try{
  if(nxMode==="recovery"){
   if(!nxSession||!nxSession.access_token)throw new Error("The recovery link is missing or expired. Request a new password reset email.");
   let response;try{response=await fetch(NX_URL+"/auth/v1/user",{method:"PUT",headers:nxHeaders(nxSession.access_token),body:JSON.stringify({password})});}catch(error){throw new Error("Cannot reach Supabase. Check your internet connection and try again.");}
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(nxApiError(response,result,"Could not update your password. Request a new reset link and try again."));
   document.getElementById("nxPassword").value="";nxSetMode("signin");msg.textContent="Password updated successfully. Sign in with your new password.";return;
  }else if(nxMode==="signup"){
   const d=await nxAuth("signup?redirect_to="+encodeURIComponent(NX_REDIRECT_URL),{email,password});
   if(d.access_token){
    nxSave(d);nxClose();nxShow("Account created. Signed in successfully.");
    try{await nxLoad();}catch(loadError){nxShow("Signed in, but workspace data could not load: "+loadError.message);}
   }else{
    msg.textContent=d.user&&Array.isArray(d.user.identities)&&d.user.identities.length===0?"An account already exists for this email. Switch to Sign in or use Forgot password.":"Account request received. Check your inbox and spam folder to confirm your email, then return here and sign in.";
   }
  }else{
   const d=await nxAuth("token?grant_type=password",{email,password});
   nxSave(d);nxClose();nxShow("Signed in successfully.");
   try{await nxLoad();}catch(loadError){nxShow("Signed in, but workspace data could not load: "+loadError.message);}
  }
 }catch(err){nxDevError("Authentication request failed.",err);msg.textContent=nxFriendlyError(err,"Authentication failed.");}
 finally{btn.disabled=false;}
});
// Intercept the existing demo form before its local-only handler so signed-in saves go to Supabase.
document.addEventListener("submit",async e=>{
 if(e.target.id!=="integrationForm")return;
 e.preventDefault();e.stopImmediatePropagation();
 if(!nxSession){nxShow("Sign in first to save an integration.");nxOpen();return;}
 const name=document.getElementById("integrationName").value.trim();
 const provider=document.getElementById("integrationType").value;
 const baseUrl=document.getElementById("integrationEndpoint").value.trim()||null;
 if(baseUrl)nxValidateEndpoint(baseUrl);
 const id=document.getElementById("integrationId").value.trim();
 if(!name)return;
 try{
  await nxFresh();
  const editing=!!id;
  const url=NX_URL+"/rest/v1/integrations"+(editing?"?id=eq."+encodeURIComponent(id):"");
  const monitorEnabled=document.getElementById("monitorEnabled").checked;
  if(monitorEnabled&&!baseUrl)throw new Error("Add a public HTTPS health endpoint before enabling scheduled monitoring.");
  const monitorSettings={monitor_enabled:monitorEnabled,monitor_interval_minutes:Number(document.getElementById("monitorInterval").value),alert_after_failures:Number(document.getElementById("monitorAlertThreshold").value),expected_status_code:document.getElementById("expectedStatusCode").value?Number(document.getElementById("expectedStatusCode").value):null,expected_content_type:document.getElementById("expectedContentType").value||null,max_latency_ms:document.getElementById("maxLatencyMs").value?Number(document.getElementById("maxLatencyMs").value):null};
  const payload=editing?{name,provider,base_url:baseUrl,...monitorSettings}:{owner_id:nxSession.user.id,workspace_id:nxWorkspaceId,name,provider,base_url:baseUrl,environment:"development",status:"unknown",...monitorSettings};
  const r=await fetch(url,{method:editing?"PATCH":"POST",headers:{...nxHeaders(nxSession.access_token),Prefer:"return=representation"},body:JSON.stringify(payload)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.message||d.details||"Could not save integration.");
  document.getElementById("modalBackdrop").classList.add("hidden");
  e.target.reset();document.getElementById("integrationId").value="";
  document.getElementById("modalTitle").textContent="Add integration";
  await nxLoad();
  if(document.getElementById("genericTitle").textContent==="Integrations")await nxRenderDataPage("integrations");
  document.querySelector("#integrationForm button[type=submit]").textContent="Save integration";
  nxShow(editing?"Integration updated.":"Integration saved in your Supabase database.");
 }catch(err){nxDevError("Integration save failed.",err);nxShow(nxFriendlyError(err,"Save failed."));}
},true);
async function nxHandleAuthRedirect(){
  const params=new URLSearchParams(location.hash.startsWith("#")?location.hash.slice(1):"");
  const accessToken=params.get("access_token");
  const refreshToken=params.get("refresh_token");
  const type=params.get("type");
  if(!accessToken||!refreshToken||!["signup","magiclink","email_change","recovery"].includes(type||""))return false;
  const response=await fetch(NX_URL+"/auth/v1/user",{headers:nxHeaders(accessToken)});
  const user=await response.json().catch(()=>({}));
  if(!response.ok||!user.id)throw new Error(nxApiError(response,user,"Email confirmation could not be completed. Please request a new confirmation email."));
  const expiresIn=Number(params.get("expires_in")||3600);
  nxSave({access_token:accessToken,refresh_token:refreshToken,token_type:params.get("token_type")||"bearer",expires_in:expiresIn,expires_at:Math.floor(Date.now()/1000)+expiresIn,user});
  history.replaceState(null,"",location.pathname+location.search);
  if(type==="recovery"){
    nxSetMode("recovery");
    document.getElementById("nxAuthBackdrop").classList.add("open");
    document.getElementById("nxAuthMessage").textContent="Recovery link verified. Enter a new password (at least 8 characters).";
    return true;
  }
  nxShow(type==="signup"?"Email confirmed. Your account is ready.":"Your sign-in link was verified.");
  await nxLoad();
  return true;
}
document.addEventListener("DOMContentLoaded",async()=>{
  try{
    if(await nxHandleAuthRedirect())return;
    nxSession=JSON.parse(localStorage.getItem(NX_SESSION_KEY)||"null");
    if(nxSession){await nxFresh();nxUpdateUI();await nxLoad();}
    else{nxUpdateUI();}
  }catch(err){
    nxDevError("Could not restore the saved session.",err);
    nxUpdateUI();
    nxShow(nxFriendlyError(err,"Could not restore your session."));
  }
});
async function nxRenderDataPage(page){
  const host=document.getElementById("genericContent");if(!host)return;
  if(page==="schema"){nxRenderSchemaLab(host);return;}
  if(!nxSession||!nxSession.access_token){host.innerHTML="<div class='empty-state'><div class='empty-icon'>⌘</div><h2>Sign in required</h2><p>Sign in to view your private workspace records.</p><button class='secondary-button' type='button' data-nx-open-auth>Sign in</button></div>";return;}
  host.innerHTML="<p class='generic-loading'>Loading workspace records…</p>";
  try{
    await nxFresh();
    const config={
      integrations:{path:"integrations?select=id,name,provider,environment,status,created_at,monitor_enabled,monitor_interval_minutes,alert_after_failures&workspace_id=eq."+encodeURIComponent(nxWorkspaceId)+"&order=created_at.desc",title:"Saved integrations",columns:[["name","Name"],["provider","Type"],["environment","Environment"],["status","Latest check"],["monitor_enabled","Monitoring"],["monitor_interval_minutes","Interval"],["alert_after_failures","Alert threshold"],["created_at","Created"]]},
      tests:{path:"integration_checks?select=id,integration_id,status,http_status,checked_at,latency_ms,summary&order=checked_at.desc&limit=100",title:"API test history",columns:[["integration_name","Integration"],["status","Result"],["http_status","HTTP status"],["latency_ms","Response time"],["summary","Details"],["checked_at","Tested at"]]},
      alerts:{path:"integration_alerts?select=integration_id,severity,status,message,last_status,consecutive_failures,first_triggered_at,resolved_at&order=first_triggered_at.desc&limit=100",title:"Monitoring alerts",columns:[["integration_name","Integration"],["severity","Severity"],["status","Status"],["message","Details"],["consecutive_failures","Failures"],["first_triggered_at","First triggered"],["resolved_at","Resolved at"]]},
      events:{path:"integration_events?select=event_type,message,severity,created_at,integration_id&order=created_at.desc&limit=50",title:"Recorded events",columns:[["event_type","Event"],["message","Details"],["severity","Severity"],["created_at","Date"]]},
      permissions:{path:"permission_mappings?select=id,permission_name,access_level,review_status,principal_type,resource_scope,data_classification,risk_level,expires_at,review_notes,created_at,integration_id&order=created_at.desc&limit=100",title:"Permission mappings",columns:[["permission_name","Permission"],["integration_name","Integration"],["principal_type","Principal"],["resource_scope","Resource scope"],["access_level","Access"],["data_classification","Data class"],["risk_level","Risk"],["review_status","Review status"],["expires_at","Expires"],["review_notes","Review notes"],["created_at","Created"]]},
      audit:{path:"audit_logs?select=action,resource_type,resource_id,details,created_at&order=created_at.desc&limit=100",title:"Audit records",columns:[["action","Action"],["resource_type","Resource"],["resource_id","Resource ID"],["created_at","Date"]]}
    }[page];
    if(page==="security"){await nxRenderSecurityReview(host);return;}
    if(!config)return;
    let permissionForm="";
    const contractNote=page==="tests"?"<div class='nx-security-intro'><b>Response metadata contract checks</b><p>Checks use HEAD only and compare HTTP status, optional Content-Type, and response time. They do not read response bodies or validate JSON schemas.</p></div>":"";
    let permissionIntegrations=[];
    if(page==="permissions"){
      const integrationsResponse=await fetch(NX_URL+"/rest/v1/integrations?select=id,name&workspace_id=eq."+encodeURIComponent(nxWorkspaceId)+"&order=name.asc",{headers:nxHeaders(nxSession.access_token)});
      permissionIntegrations=await integrationsResponse.json().catch(()=>[]);
      if(!integrationsResponse.ok)throw new Error(nxApiError(integrationsResponse,permissionIntegrations,"Could not load integrations."));
      permissionForm=permissionIntegrations.length
        ? "<form id='nxPermissionForm' class='nx-permission-form'><input type='hidden' id='nxPermissionId' value=''><h3 id='nxPermissionFormTitle'>Add a permission mapping</h3><label for='nxPermissionIntegration'>Integration</label><select id='nxPermissionIntegration' required>"+permissionIntegrations.map(x=>"<option value='"+nxEscape(x.id)+"'>"+nxEscape(x.name)+"</option>").join("")+"</select><label for='nxPermissionName'>Permission name</label><input id='nxPermissionName' maxlength='120' required placeholder='e.g. contacts.read'><label for='nxPermissionPrincipal'>Principal type</label><select id='nxPermissionPrincipal'><option value='user'>User</option><option value='service'>Service</option><option value='agent'>AI agent</option><option value='team'>Team</option></select><label for='nxPermissionScope'>Resource scope</label><input id='nxPermissionScope' maxlength='500' placeholder='e.g. contacts:read or tenant/project/*'><label for='nxPermissionAccess'>Access level</label><select id='nxPermissionAccess'><option value='read'>Read</option><option value='write'>Write</option><option value='admin'>Admin</option></select><label for='nxPermissionDataClass'>Data classification</label><select id='nxPermissionDataClass'><option value='public'>Public</option><option value='internal' selected>Internal</option><option value='confidential'>Confidential</option><option value='restricted'>Restricted</option></select><label for='nxPermissionRisk'>Risk level</label><select id='nxPermissionRisk'><option value='low'>Low</option><option value='medium' selected>Medium</option><option value='high'>High</option><option value='critical'>Critical</option></select><label for='nxPermissionExpiry'>Access expiry (optional)</label><input id='nxPermissionExpiry' type='datetime-local'><label for='nxPermissionReview'>Review status</label><select id='nxPermissionReview'><option value='unreviewed'>Unreviewed</option><option value='needs_review'>Needs review</option><option value='approved'>Approved</option><option value='blocked'>Blocked</option></select><label for='nxPermissionNotes'>Review notes</label><textarea id='nxPermissionNotes' maxlength='2000' rows='3' placeholder='Reason, owner, approval reference, or review notes'></textarea><button class='primary-button' type='submit'>Save permission mapping</button><button class='secondary-button hidden' id='nxPermissionCancel' type='button'>Cancel edit</button><p class='nx-form-note'>Mappings are entered manually; NEXORA does not discover provider permissions or enforce them at the external service. These fields support governance review only.</p></form>"
        : "<div class='nx-form-note'>Add an integration first before recording its permission mappings.</div>";
    }
    const response=await fetch(NX_URL+"/rest/v1/"+config.path,{headers:nxHeaders(nxSession.access_token)});
    const data=await response.json().catch(()=>[]);
    if(!response.ok)throw new Error(nxApiError(response,data,"Unable to load these records."));
    if(page==="tests"&&data.length){const ir=await fetch(NX_URL+"/rest/v1/integrations?select=id,name&workspace_id=eq."+encodeURIComponent(nxWorkspaceId),{headers:nxHeaders(nxSession.access_token)});if(!ir.ok){const error=await ir.json().catch(()=>({}));throw new Error(nxApiError(ir,error,"Could not load integration names for API tests."));}const integrations=await ir.json().catch(()=>[]);const names={};integrations.forEach(x=>names[x.id]=x.name);data.forEach(row=>row.integration_name=names[row.integration_id]||"Deleted integration");}
    if(page==="permissions"&&data.length){const permissionNames={};permissionIntegrations.forEach(item=>permissionNames[item.id]=item.name);data.forEach(row=>row.integration_name=permissionNames[row.integration_id]||"Unknown integration");}
    if(page==="alerts"&&data.length){const ir=await fetch(NX_URL+"/rest/v1/integrations?select=id,name&workspace_id=eq."+encodeURIComponent(nxWorkspaceId),{headers:nxHeaders(nxSession.access_token)});if(!ir.ok){const error=await ir.json().catch(()=>({}));throw new Error(nxApiError(ir,error,"Could not load integration names for alerts."));}const integrations=await ir.json().catch(()=>[]);const names={};integrations.forEach(x=>names[x.id]=x.name);data.forEach(row=>row.integration_name=names[row.integration_id]||"Deleted integration");}
    if(page==="integrations"&&data.length){const checksResponse=await fetch(NX_URL+"/rest/v1/integration_checks?select=integration_id,status,checked_at&order=checked_at.desc&limit=100",{headers:nxHeaders(nxSession.access_token)});if(!checksResponse.ok){const error=await checksResponse.json().catch(()=>({}));throw new Error(nxApiError(checksResponse,error,"Could not load latest integration check statuses."));}const checkRows=await checksResponse.json().catch(()=>[]);const latestChecksById={};for(const check of checkRows){if(!latestChecksById[check.integration_id])latestChecksById[check.integration_id]=check;}data.forEach(row=>{row.status=latestChecksById[row.id]?.status||"not_checked";});}
    if(!data.length){const emptyTitle=page==="alerts"?"No alerts":page==="tests"?"No API tests yet":"No records yet";const emptyText=page==="alerts"?"No monitoring alerts have been opened. Enable monitoring on an integration to start receiving in-app alerts.":page==="tests"?"Run a check from the Integrations page to create your first API test result.":config.title+" will appear here when they are added to your workspace.";host.innerHTML=contractNote+permissionForm+"<div class='empty-state'><div class='empty-icon'>⌘</div><h2>"+emptyTitle+"</h2><p>"+emptyText+"</p>"+(page==="tests"?"<button class='secondary-button' type='button' data-go='integrations'>Open integrations</button>":"")+"</div>";if(page==="permissions")nxBindPermissionForm();return;}
    const headers=config.columns.map(c=>"<th>"+c[1]+"</th>").join("");
    const body=data.map(row=>"<tr>"+config.columns.map(c=>{const key=c[0];let value=row[key];if(key==="status"&&page==="integrations")value=value==="healthy"?"Operational":value==="degraded"?"Degraded":value==="down"?"Down":"Not checked";else if(key==="monitor_enabled")value=value?"Active":"Paused";else if(key==="monitor_interval_minutes")value=String(value)+" min";else if(key==="first_triggered_at"||key==="resolved_at"||key==="created_at"||key==="checked_at"||key==="expires_at")value=value?new Date(value).toLocaleString():"—";else if(key==="latency_ms")value=value==null?"—":String(value)+" ms";return "<td>"+nxEscape(value==null?"—":typeof value==="object"?JSON.stringify(value):value)+"</td>";}).join("")+(page==="tests"?"<td><button class='secondary-button nx-rerun-test' type='button' data-id='"+nxEscape(row.integration_id)+"'>Run again</button></td>": "")+(page==="permissions"?"<td class='nx-permission-actions'><button class='secondary-button nx-edit-permission' type='button' data-id='"+nxEscape(row.id)+"'>Edit</button> <button class='secondary-button nx-delete-permission' type='button' data-id='"+nxEscape(row.id)+"'>Delete</button></td>":"")+"</tr>").join("");
    host.innerHTML=contractNote+permissionForm+"<div class='generic-table-heading'><h2>"+config.title+"</h2><span>"+data.length+" record(s)</span></div><div class='table-wrap'><table><thead><tr>"+headers+((page==="permissions"||page==="tests")?"<th>Actions</th>":"")+"</tr></thead><tbody>"+body+"</tbody></table></div>";if(page==="permissions"){nxBindPermissionForm();nxBindPermissionActions();}if(page==="tests")nxBindTestActions();
  }catch(error){nxDevError("Could not load workspace records.",error);host.innerHTML="<div class='empty-state'><h2>Could not load records</h2><p>"+nxEscape(nxFriendlyError(error,"Please try again."))+"</p><button class='secondary-button' type='button' data-nx-retry-page='"+nxEscape(page)+"'>Retry</button></div>";}
}


async function nxRenderSecurityReview(host){
  const headers=nxHeaders(nxSession.access_token);
  const [integrationsResponse,permissionsResponse,checksResponse]=await Promise.all([
    fetch(NX_URL+"/rest/v1/integrations?select=id,name,base_url,monitor_enabled,monitor_interval_minutes,expected_status_code,expected_content_type,max_latency_ms&workspace_id=eq."+encodeURIComponent(nxWorkspaceId)+"&order=created_at.desc",{headers}),
    fetch(NX_URL+"/rest/v1/permission_mappings?select=integration_id,permission_name,access_level,review_status,principal_type,resource_scope,data_classification,risk_level,expires_at,review_notes&limit=500",{headers}),
    fetch(NX_URL+"/rest/v1/integration_checks?select=integration_id,status,checked_at&order=checked_at.desc&limit=1000",{headers})
  ]);
  const integrations=await integrationsResponse.json().catch(()=>[]);
  const permissions=await permissionsResponse.json().catch(()=>[]);
  const checks=await checksResponse.json().catch(()=>[]);
  if(!integrationsResponse.ok)throw new Error(nxApiError(integrationsResponse,integrations,"Could not load integration settings."));
  if(!permissionsResponse.ok)throw new Error(nxApiError(permissionsResponse,permissions,"Could not load permission mappings."));
  if(!checksResponse.ok)throw new Error(nxApiError(checksResponse,checks,"Could not load check history."));

  const latest={};
  for(const check of checks){if(!latest[check.integration_id])latest[check.integration_id]=check;}
  const permissionGroups={};
  for(const permission of permissions){(permissionGroups[permission.integration_id] ||= []).push(permission);}

  if(!integrations.length){
    host.innerHTML="<div class='nx-security-intro'><b>Configuration review only</b><p>This review checks saved settings and recorded check history. It does not perform penetration testing or send requests to your endpoints.</p></div><div class='empty-state'><h2>No integrations to review</h2><p>Add an integration to begin reviewing its configuration.</p><button class='secondary-button' type='button' data-go='integrations'>Open integrations</button></div>";
    return;
  }

  const cards=integrations.map(item=>{
    const findings=[];
    const add=(level,title,detail)=>findings.push({level,title,detail});
    if(!item.base_url){
      add("warning","Health endpoint is missing","Add a real endpoint that you own before running checks or enabling monitoring.");
    }else{
      try{
        const endpoint=new URL(item.base_url);
        if(endpoint.protocol!=="https:")add("critical","Endpoint does not use HTTPS","Use HTTPS so endpoint traffic is encrypted.");
        if(endpoint.username||endpoint.password)add("critical","Endpoint URL contains embedded credentials","Remove credentials from the URL and rotate any exposed credential.");
        if(endpoint.port&&endpoint.port!=="443")add("critical","Endpoint uses a non-standard HTTPS port","The current health-check service only accepts the standard HTTPS port (443).");
        const hostname=endpoint.hostname.toLowerCase().replace(/^\[|\]$/g,"");
        if(hostname==="localhost"||hostname.endsWith(".localhost")||hostname.endsWith(".local")||hostname.endsWith(".internal"))add("critical","Endpoint uses a local or internal hostname","Use a public DNS hostname. Local and internal hostnames are rejected by the health-check service.");
        if(hostname.includes(":")||/^(?:\d{1,3}\.){3}\d{1,3}$/.test(hostname))add("critical","Endpoint uses an IP address instead of a DNS hostname","The current health-check service accepts public DNS hostnames only; literal IP addresses are rejected.");
        if(endpoint.search||endpoint.hash)add("warning","Endpoint URL contains query or fragment data","Review the URL manually and remove any API keys, tokens, or other secrets from query parameters or fragments.");

      }catch{
        add("warning","Endpoint URL is invalid","Edit the integration and enter a valid public HTTPS health endpoint.");
      }
    }
    if(!item.monitor_enabled)add("info","Scheduled monitoring is paused","No automatic checks will run for this integration until monitoring is enabled.");
    if(item.expected_status_code==null)add("info","Expected HTTP status is not configured","Consider selecting the exact successful status your health endpoint should return.");
    if(item.expected_content_type==null)add("info","Response Content-Type is not configured","Consider selecting the expected media type returned by the endpoint HEAD response.");
    if(item.max_latency_ms==null)add("info","Response-time threshold is not configured","Consider setting a maximum response time for this endpoint.");
    const last=latest[item.id];
    if(!last)add("info","No recorded check evidence","No health-check result has been recorded for this integration yet.");
    else{
      if(last.status!=="healthy")add("warning","Latest recorded check is not healthy","The latest recorded result is "+String(last.status||"unknown")+". Review the API Tests page and confirm the endpoint is responding as expected.");
      if(Date.now()-new Date(last.checked_at).getTime()>86400000)add("warning","Latest check is older than 24 hours","The most recent recorded check is stale; run a new check before relying on its status.");
    }

    const mapped=permissionGroups[item.id]||[];
    const needsReview=mapped.filter(p=>p.review_status==="unreviewed"||p.review_status==="needs_review");
    if(needsReview.length)add("warning","Permission mappings need review",needsReview.length+" manually entered permission mapping(s) are still marked for review.");
    const unapprovedAdmin=mapped.filter(p=>p.access_level==="admin"&&p.review_status!=="approved");
    if(unapprovedAdmin.length)add("warning","Admin access is not marked approved",unapprovedAdmin.length+" admin-level mapping(s) are not marked approved. Confirm they are genuinely required.");
    const expired=mapped.filter(p=>p.expires_at&&new Date(p.expires_at).getTime()<Date.now());
    if(expired.length)add("critical","Expired permission mappings",expired.length+" mapping(s) have passed their recorded expiry date. Confirm access has been revoked at the provider; NEXORA does not revoke it automatically.");
    const highRisk=mapped.filter(p=>["high","critical"].includes(p.risk_level)&&p.review_status!=="approved");
    if(highRisk.length)add("warning","High-risk permissions need approval",highRisk.length+" high or critical risk mapping(s) are not marked approved.");

    const content=findings.length
      ? "<ul class='nx-security-findings'>"+findings.map(f=>"<li><span class='nx-security-level "+f.level+"'>"+(f.level==="critical"?"High priority":f.level==="warning"?"Review":"Info")+"</span><div><b>"+nxEscape(f.title)+"</b><p>"+nxEscape(f.detail)+"</p></div></li>").join("")+"</ul>"
      : "<p class='nx-security-clear'>No configuration flags were found in the fields reviewed. This is not a security certification.</p>";
    return "<article class='nx-security-card'><div class='nx-security-card-head'><div><h3>"+nxEscape(item.name||"Unnamed integration")+"</h3><p>"+(item.monitor_enabled?"Scheduled monitoring enabled":"Scheduled monitoring paused")+"</p></div><span class='nx-security-count'>"+findings.length+" item(s)</span></div>"+content+"</article>";
  }).join("");

  const critical=integrations.reduce((n,item)=>{
    if(!item.base_url)return n;
    try{const u=new URL(item.base_url);return n+((u.protocol!=="https:"||u.username||u.password)?1:0);}catch{return n+1;}
  },0);
  host.innerHTML="<div class='nx-security-intro'><b>Configuration review — not a penetration test</b><p>NEXORA reviews saved endpoint settings, monitoring configuration, recent check timestamps, and manually entered permission mappings. It does not scan external systems, inspect API response bodies, or verify real-world authorization.</p><div class='nx-security-summary'><span><strong>"+integrations.length+"</strong> integration(s) reviewed</span><span><strong>"+critical+"</strong> endpoint configuration issue(s)</span></div></div><div class='nx-security-grid'>"+cards+"</div>";
}

function nxBindTestActions(){
  const host=document.getElementById("genericContent");
  if(!host||host.dataset.testActionsBound==="true")return;
  host.dataset.testActionsBound="true";
  host.addEventListener("click",event=>{
    const button=event.target.closest(".nx-rerun-test");
    if(button&&button.dataset.id)nxRunCheck(button.dataset.id,button);
  });
}
function nxBindPermissionForm(){
  const form=document.getElementById("nxPermissionForm");
  if(!form)return;
  const cancel=document.getElementById("nxPermissionCancel");
  if(cancel)cancel.addEventListener("click",()=>{
    form.reset();
    document.getElementById("nxPermissionId").value="";
    document.getElementById("nxPermissionFormTitle").textContent="Add a permission mapping";
    form.querySelector("button[type='submit']").textContent="Save permission mapping";
    cancel.classList.add("hidden");
  });
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=form.querySelector("button[type='submit']");
    button.disabled=true;
    try{
      await nxFresh();
      const id=document.getElementById("nxPermissionId").value;
      const expiryValue=document.getElementById("nxPermissionExpiry").value;
      const payload={
        integration_id:document.getElementById("nxPermissionIntegration").value,
        permission_name:document.getElementById("nxPermissionName").value.trim(),
        principal_type:document.getElementById("nxPermissionPrincipal").value,
        resource_scope:document.getElementById("nxPermissionScope").value.trim()||null,
        access_level:document.getElementById("nxPermissionAccess").value,
        data_classification:document.getElementById("nxPermissionDataClass").value,
        risk_level:document.getElementById("nxPermissionRisk").value,
        expires_at:expiryValue?new Date(expiryValue).toISOString():null,
        review_status:document.getElementById("nxPermissionReview").value,
        review_notes:document.getElementById("nxPermissionNotes").value.trim()||null
      };
      if(!payload.permission_name)throw new Error("Enter a permission name.");
      const response=await fetch(NX_URL+"/rest/v1/permission_mappings"+(id?"?id=eq."+encodeURIComponent(id):""),{
        method:id?"PATCH":"POST",
        headers:{...nxHeaders(nxSession.access_token),Prefer:"return=minimal"},
        body:JSON.stringify(payload)
      });
      if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(nxApiError(response,error,id?"Could not update permission mapping.":"Could not save permission mapping."));}
      await nxRenderDataPage("permissions");
      nxShow(id?"Permission mapping updated.":"Permission mapping saved.");
    }catch(error){nxDevError("Permission mapping save failed.",error);nxShow(nxFriendlyError(error,"Could not save permission mapping."));button.disabled=false;}
  });
}
function nxBindPermissionActions(){
  const host=document.getElementById("genericContent");
  if(!host||host.dataset.permissionActionsBound==="true")return;
  host.dataset.permissionActionsBound="true";
  host.addEventListener("click",async event=>{
    const edit=event.target.closest(".nx-edit-permission");
    const remove=event.target.closest(".nx-delete-permission");
    const button=edit||remove;
    if(!button||!nxSession)return;
    const id=button.dataset.id;
    if(!id)return;
    if(remove&&!confirm("Delete this permission mapping? This action cannot be undone."))return;
    button.disabled=true;
    try{
      await nxFresh();
      if(edit){
        const response=await fetch(NX_URL+"/rest/v1/permission_mappings?id=eq."+encodeURIComponent(id)+"&select=id,integration_id,permission_name,access_level,review_status,principal_type,resource_scope,data_classification,risk_level,expires_at,review_notes",{headers:nxHeaders(nxSession.access_token)});
        const rows=await response.json().catch(()=>[]);
        if(!response.ok||!rows[0]){const error=Array.isArray(rows)?{}:rows;throw new Error(nxApiError(response,error,"Could not load this permission mapping."));}
        const item=rows[0];
        document.getElementById("nxPermissionId").value=item.id;
        document.getElementById("nxPermissionIntegration").value=item.integration_id;
        document.getElementById("nxPermissionName").value=item.permission_name;
        document.getElementById("nxPermissionPrincipal").value=item.principal_type||"user";
        document.getElementById("nxPermissionScope").value=item.resource_scope||"";
        document.getElementById("nxPermissionAccess").value=item.access_level;
        document.getElementById("nxPermissionDataClass").value=item.data_classification||"internal";
        document.getElementById("nxPermissionRisk").value=item.risk_level||"medium";
        document.getElementById("nxPermissionExpiry").value=item.expires_at?new Date(item.expires_at).toISOString().slice(0,16):"";
        document.getElementById("nxPermissionReview").value=item.review_status;
        document.getElementById("nxPermissionNotes").value=item.review_notes||"";
        document.getElementById("nxPermissionFormTitle").textContent="Edit permission mapping";
        document.querySelector("#nxPermissionForm button[type='submit']").textContent="Update permission mapping";
        document.getElementById("nxPermissionCancel").classList.remove("hidden");
        document.getElementById("nxPermissionForm").scrollIntoView({behavior:"smooth",block:"start"});
      }else{
        const response=await fetch(NX_URL+"/rest/v1/permission_mappings?id=eq."+encodeURIComponent(id),{
          method:"DELETE",headers:{...nxHeaders(nxSession.access_token),Prefer:"return=minimal"}
        });
        if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(nxApiError(response,error,"Could not delete permission mapping."));}
        await nxRenderDataPage("permissions");
        nxShow("Permission mapping deleted.");
      }
    }catch(error){nxDevError("Permission action failed.",error);nxShow(nxFriendlyError(error,"Permission action failed."));button.disabled=false;}
  });
}
document.addEventListener("click",async event=>{
  const button=event.target.closest(".nx-delete-integration");
  if(!button)return;
  const id=button.dataset.id;
  if(!id||!nxSession)return;
  if(!confirm("Delete this integration and its linked workspace records? An audit entry will be retained."))return;
  button.disabled=true;
  try{
    await nxFresh();
    const response=await fetch(NX_URL+"/rest/v1/integrations?id=eq."+encodeURIComponent(id),{
      method:"DELETE",headers:{...nxHeaders(nxSession.access_token),Prefer:"return=minimal"}
    });
    if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(nxApiError(response,error,"Could not delete this integration."));}
    await nxLoad();
    if(document.getElementById("genericTitle").textContent==="Integrations")await nxRenderDataPage("integrations");
    nxShow("Integration deleted. Its audit record is retained.");
  }catch(error){nxDevError("Integration delete failed.",error);nxShow(nxFriendlyError(error,"Delete failed."));button.disabled=false;}
});

function nxSchemaTypeMatches(value,type){
  if(type==="null")return value===null;
  if(type==="object")return value!==null&&typeof value==="object"&&!Array.isArray(value);
  if(type==="array")return Array.isArray(value);
  if(type==="string")return typeof value==="string";
  if(type==="number")return typeof value==="number"&&Number.isFinite(value);
  if(type==="integer")return typeof value==="number"&&Number.isInteger(value);
  if(type==="boolean")return typeof value==="boolean";
  return true;
}
function nxValidateSchema(value,schema,path="$",errors=[],depth=0){
  if(depth>20){errors.push(path+": maximum schema depth exceeded");return errors;}
  if(!schema||typeof schema!=="object"||Array.isArray(schema)){errors.push(path+": schema must be a JSON object");return errors;}
  if(schema.type){const types=Array.isArray(schema.type)?schema.type:[schema.type];if(!types.some(type=>nxSchemaTypeMatches(value,type))){errors.push(path+": expected "+types.join(" or "));return errors;}}
  if(Object.prototype.hasOwnProperty.call(schema,"const")&&JSON.stringify(value)!==JSON.stringify(schema.const))errors.push(path+": value does not match const");
  if(Array.isArray(schema.enum)&&!schema.enum.some(item=>JSON.stringify(item)===JSON.stringify(value)))errors.push(path+": value is not in enum");
  if(typeof value==="string"){
    if(Number.isInteger(schema.minLength)&&value.length<schema.minLength)errors.push(path+": shorter than minLength "+schema.minLength);
    if(Number.isInteger(schema.maxLength)&&value.length>schema.maxLength)errors.push(path+": longer than maxLength "+schema.maxLength);
    if(typeof schema.pattern==="string"){try{if(!(new RegExp(schema.pattern)).test(value))errors.push(path+": does not match pattern");}catch{errors.push(path+": schema pattern is invalid");}}
  }
  if(typeof value==="number"){
    if(typeof schema.minimum==="number"&&value<schema.minimum)errors.push(path+": below minimum "+schema.minimum);
    if(typeof schema.maximum==="number"&&value>schema.maximum)errors.push(path+": above maximum "+schema.maximum);
  }
  if(Array.isArray(value)){
    if(Number.isInteger(schema.minItems)&&value.length<schema.minItems)errors.push(path+": fewer than minItems "+schema.minItems);
    if(Number.isInteger(schema.maxItems)&&value.length>schema.maxItems)errors.push(path+": more than maxItems "+schema.maxItems);
    if(schema.items&&typeof schema.items==="object")value.forEach((item,index)=>nxValidateSchema(item,schema.items,path+"["+index+"]",errors,depth+1));
  }
  if(value!==null&&typeof value==="object"&&!Array.isArray(value)){
    if(Array.isArray(schema.required))schema.required.forEach(key=>{if(!Object.prototype.hasOwnProperty.call(value,key))errors.push(path+": missing required property '"+key+"'");});
    if(schema.properties&&typeof schema.properties==="object")Object.keys(schema.properties).forEach(key=>{if(Object.prototype.hasOwnProperty.call(value,key))nxValidateSchema(value[key],schema.properties[key],path+"."+key,errors,depth+1);});
    if(schema.additionalProperties===false&&schema.properties&&typeof schema.properties==="object")Object.keys(value).filter(key=>!Object.prototype.hasOwnProperty.call(schema.properties,key)).forEach(key=>errors.push(path+": unexpected property '"+key+"'"));
  }
  return errors;
}
function nxRenderSchemaLab(host){
  host.innerHTML="<div class='nx-security-intro'><b>Local JSON Schema validation</b><p>Paste a sample API response and a schema. Validation runs in this browser only; content is not sent to NEXORA or saved. Supported common keywords: type, required, properties, additionalProperties, items, enum, const, string/number/array limits, and pattern. This is a subset of JSON Schema and does not call an external API.</p></div><div class='nx-schema-lab'><section><label for='nxSchemaSample'>Sample JSON response</label><textarea id='nxSchemaSample' rows='12' spellcheck='false'>{\n  \"id\": 42,\n  \"name\": \"NEXORA\",\n  \"active\": true,\n  \"tags\": [\"api\", \"monitoring\"]\n}</textarea></section><section><label for='nxSchemaDefinition'>JSON Schema</label><textarea id='nxSchemaDefinition' rows='12' spellcheck='false'>{\n  \"type\": \"object\",\n  \"required\": [\"id\", \"name\", \"active\"],\n  \"properties\": {\n    \"id\": { \"type\": \"integer\", \"minimum\": 1 },\n    \"name\": { \"type\": \"string\", \"minLength\": 1 },\n    \"active\": { \"type\": \"boolean\" },\n    \"tags\": { \"type\": \"array\", \"items\": { \"type\": \"string\" } }\n  },\n  \"additionalProperties\": false\n}</textarea></section><div class='nx-schema-actions'><button class='primary-button' id='nxRunSchemaValidation' type='button'>Validate JSON</button><button class='secondary-button' id='nxResetSchemaSample' type='button'>Reset example</button></div><div class='nx-schema-result' id='nxSchemaResult' role='status'>Ready to validate. No API request will be sent.</div></div>";
  const sample=document.getElementById("nxSchemaSample"),definition=document.getElementById("nxSchemaDefinition"),result=document.getElementById("nxSchemaResult");
  document.getElementById("nxRunSchemaValidation").addEventListener("click",()=>{
    try{const data=JSON.parse(sample.value),schema=JSON.parse(definition.value),errors=nxValidateSchema(data,schema);result.className="nx-schema-result "+(errors.length?"has-errors":"is-valid");result.textContent=errors.length?"Validation failed — "+errors.length+" issue(s):\n"+errors.slice(0,50).map((e,i)=>(i+1)+". "+e).join("\n"):"Validation passed. The sample JSON matches the supported schema rules.";}
    catch(error){result.className="nx-schema-result has-errors";result.textContent="Invalid JSON: "+error.message;}
  });
  document.getElementById("nxResetSchemaSample").addEventListener("click",()=>{sample.value='{\n  "id": 42,\n  "name": "NEXORA",\n  "active": true,\n  "tags": ["api", "monitoring"]\n}';definition.value='{\n  "type": "object",\n  "required": ["id", "name", "active"],\n  "properties": {\n    "id": { "type": "integer", "minimum": 1 },\n    "name": { "type": "string", "minLength": 1 },\n    "active": { "type": "boolean" },\n    "tags": { "type": "array", "items": { "type": "string" } }\n  },\n  "additionalProperties": false\n}';result.className="nx-schema-result";result.textContent="Example restored. Ready to validate.";});
}

window.nxRenderDataPage=nxRenderDataPage;

async function nxRunCheck(id,button){if(!nxSession)return;if(button)button.disabled=true;nxShow("Running endpoint check…");try{await nxFresh();const response=await fetch(NX_URL+"/functions/v1/run-integration-check",{method:"POST",headers:nxHeaders(nxSession.access_token),body:JSON.stringify({integration_id:id})});const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(nxApiError(response,result,"Endpoint check failed."));await nxLoad();if(document.getElementById("genericTitle").textContent==="Integrations")await nxRenderDataPage("integrations");nxShow("Check "+result.status+" · "+result.latency_ms+" ms");}catch(error){nxDevError("Endpoint check failed.",error);nxShow(nxFriendlyError(error,"Could not run endpoint check."));}finally{if(button)button.disabled=false;}}
document.addEventListener("click",event=>{const button=event.target.closest(".nx-check-integration");if(button)nxRunCheck(button.dataset.checkId,button);});
document.addEventListener("click",event=>{
 const openAuth=event.target.closest("[data-nx-open-auth]");
 if(openAuth){nxOpen();return;}
 const retry=event.target.closest("[data-nx-retry-page]");
 if(retry&&retry.dataset.nxRetryPage)nxRenderDataPage(retry.dataset.nxRetryPage);
});

document.addEventListener("click",async event=>{
 const button=event.target.closest(".nx-edit-integration");
 if(!button||!nxSession)return;
 button.disabled=true;
 try{
  await nxFresh();
  const r=await fetch(NX_URL+"/rest/v1/integrations?id=eq."+encodeURIComponent(button.dataset.editId)+"&select=id,name,provider,base_url,monitor_enabled,monitor_interval_minutes,alert_after_failures,expected_status_code,expected_content_type,max_latency_ms",{headers:nxHeaders(nxSession.access_token)});
  const data=await r.json().catch(()=>[]);
  const item=Array.isArray(data)?data[0]:null;
  if(!r.ok||!item){const error=Array.isArray(data)?{}:data;throw new Error(nxApiError(r,error,"Could not load this integration."));}
  document.getElementById("integrationId").value=item.id;
  document.getElementById("integrationName").value=item.name||"";
  document.getElementById("integrationType").value=item.provider||"Custom API";
  document.getElementById("integrationEndpoint").value=item.base_url||"";
  document.getElementById("monitorEnabled").checked=!!item.monitor_enabled;
  document.getElementById("monitorInterval").value=String(item.monitor_interval_minutes||15);
  document.getElementById("monitorAlertThreshold").value=String(item.alert_after_failures||2);
  document.getElementById("expectedStatusCode").value=item.expected_status_code==null?"":String(item.expected_status_code);
  document.getElementById("expectedContentType").value=item.expected_content_type||"";
  document.getElementById("maxLatencyMs").value=item.max_latency_ms==null?"":String(item.max_latency_ms);
  document.getElementById("modalTitle").textContent="Edit integration";
  document.querySelector("#integrationForm button[type=submit]").textContent="Save changes";
  modalReturnFocus=document.activeElement;
  document.getElementById("modalBackdrop").classList.remove("hidden");
  document.getElementById("integrationName").focus();
 }catch(error){nxDevError("Could not load the integration for editing.",error);nxShow(nxFriendlyError(error,"Could not edit integration."));}
 finally{button.disabled=false;}
});

window.nxRefreshDashboard=async function(){if(!nxSession||!nxSession.access_token)throw new Error("Sign in to refresh workspace data.");await nxLoad();const page=document.getElementById("genericTitle")?.textContent;if(page==="Integrations")await nxRenderDataPage("integrations");if(page==="Alerts")await nxRenderDataPage("alerts");};

document.getElementById("nxWorkspaceSelect")?.addEventListener("change",async event=>{
 const next=event.target.value;if(!next||next===nxWorkspaceId)return;
 nxWorkspaceId=next;try{localStorage.setItem("nx_active_workspace",next);}catch(e){/* Storage blocked; the choice lasts for this tab only. */}
 try{await nxLoad();if(document.getElementById("genericTitle").textContent==="Integrations")await nxRenderDataPage("integrations");nxShow("Workspace switched.");}
 catch(error){nxDevError("Workspace switch failed.",error);nxShow(nxFriendlyError(error,"Could not switch workspace."));}
});
document.getElementById("nxCreateWorkspace")?.addEventListener("click",async()=>{
 const name=window.prompt("Enter a name for the new workspace:");
 if(name===null)return;
 if(name.trim().length<2){nxShow("Workspace name must contain at least 2 characters.");return;}
 const button=document.getElementById("nxCreateWorkspace");button.disabled=true;
 try{
  await nxFresh();
  const response=await fetch(NX_URL+"/rest/v1/rpc/create_workspace",{method:"POST",headers:nxHeaders(nxSession.access_token),body:JSON.stringify({p_name:name.trim()})});
  const data=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(nxApiError(response,data,"Workspace creation failed."));
  nxWorkspaceId=data;try{localStorage.setItem("nx_active_workspace",data);}catch(e){/* Storage blocked; the choice lasts for this tab only. */}
  await nxLoad();nxShow("Workspace created.");
 }catch(error){nxDevError("Workspace creation failed.",error);nxShow(nxFriendlyError(error,"Workspace creation failed."));}
 finally{button.disabled=false;}
});
