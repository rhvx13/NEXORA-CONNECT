const NX_AI_URL="https://eedjvenirllpcwaasbjn.supabase.co";
const NX_AI_KEY="sb_publishable_T3tUbLp25AUuUwWO25CbOw_iw6YDWN2";
const NX_AI_SESSION_KEY="nexora_auth_session_v1";
const NX_AI_WORKSPACE_KEY="nx_active_workspace";
const NX_AI_FUNCTION=NX_AI_URL+"/functions/v1/nexora-ai-dev";
const NX_AI_HISTORY_KEY="nexora_ai_chat_history_v1";
const $=id=>document.getElementById(id);
let conversations=[];
let activeId=null;
let busy=false;
let selectedAttachments=[];

function readContext(){
  let session;
  try{session=JSON.parse(localStorage.getItem(NX_AI_SESSION_KEY)||"null");}
  catch{throw new Error("Your saved sign-in session could not be read. Sign in again from VORZALUNE CONNECT.");}
  const workspaceId=localStorage.getItem(NX_AI_WORKSPACE_KEY);
  if(!session?.access_token)throw new Error("Sign in to VORZALUNE CONNECT before chatting.");
  if(!workspaceId)throw new Error("Choose a workspace in VORZALUNE CONNECT before chatting.");
  return{session,workspaceId};
}
function saveSession(session){
  if(session&&!session.expires_at&&session.expires_in)session.expires_at=Math.floor(Date.now()/1000)+Number(session.expires_in);
  localStorage.setItem(NX_AI_SESSION_KEY,JSON.stringify(session));
  return session;
}
let refreshPromise=null;
async function refreshSession(session){
  if(!session?.refresh_token)throw new Error("Your sign-in session needs refreshing. Return to VORZALUNE CONNECT and sign in again.");
  if(refreshPromise)return refreshPromise;
  refreshPromise=(async()=>{
    const response=await fetch(NX_AI_URL+"/auth/v1/token?grant_type=refresh_token",{
      method:"POST",headers:{"Content-Type":"application/json","apikey":NX_AI_KEY},
      body:JSON.stringify({refresh_token:session.refresh_token})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok||!data.access_token||!data.refresh_token){
      try{localStorage.removeItem(NX_AI_SESSION_KEY);}catch{}
      throw new Error(data.msg||data.message||data.error_description||"Your session could not be refreshed. Sign in again from VORZALUNE CONNECT.");
    }
    return saveSession(data);
  })().finally(()=>{refreshPromise=null;});
  return refreshPromise;
}
async function getFreshSession(session){
  const expiry=Number(session.expires_at||0);
  if(!expiry||expiry*1000>Date.now()+60000)return session;
  return refreshSession(session);
}
function loadHistory(){
  try{const saved=JSON.parse(localStorage.getItem(NX_AI_HISTORY_KEY)||"[]");conversations=Array.isArray(saved)?saved.filter(c=>c&&Array.isArray(c.messages)):[];}catch{conversations=[];}
}
function saveHistory(){try{localStorage.setItem(NX_AI_HISTORY_KEY,JSON.stringify(conversations.slice(0,30)));}catch{}}
function activeConversation(){return conversations.find(c=>c.id===activeId)||null;}
function escapeText(value){return String(value??"");}
function renderHistory(){
  const host=$("nxChatHistory");host.replaceChildren();
  conversations.slice().reverse().forEach(c=>{
    const row=document.createElement("div");row.className="nx-chat-history-row"+(c.id===activeId?" active":"");
    const open=document.createElement("button");open.type="button";open.className="nx-chat-history-item";open.textContent=c.title||"New conversation";open.title=open.textContent;
    open.addEventListener("click",()=>{activeId=c.id;renderChat();renderHistory();closeSidebar();});
    const remove=document.createElement("button");remove.type="button";remove.className="nx-chat-delete";remove.textContent="×";remove.title="Delete conversation";remove.setAttribute("aria-label","Delete "+(c.title||"conversation"));
    remove.addEventListener("click",event=>{event.stopPropagation();deleteConversation(c.id);});
    row.append(open,remove);host.appendChild(row);
  });
  const clear=$("nxChatClearAll");if(clear)clear.disabled=conversations.length===0;
}
function deleteConversation(id){
  const index=conversations.findIndex(c=>c.id===id);if(index<0)return;
  conversations.splice(index,1);
  if(activeId===id)activeId=null;
  saveHistory();renderHistory();renderChat();
}
function deleteAllConversations(){
  if(!conversations.length)return;
  if(!window.confirm("Delete all saved conversations? This cannot be undone."))return;
  conversations=[];activeId=null;saveHistory();renderHistory();renderChat();
}
function getAccountInitials(){
  try{
    const session=JSON.parse(localStorage.getItem(NX_AI_SESSION_KEY)||"null");
    const user=session?.user||{};
    const fullName=String(user.user_metadata?.full_name||user.user_metadata?.name||user.user_metadata?.display_name||"").trim();
    const source=fullName||String(user.email||"").split("@")[0].replace(/[._-]+/g," ").trim();
    const parts=source.split(/\s+/).filter(Boolean);
    if(parts.length>1)return (Array.from(parts[0])[0]+Array.from(parts[1])[0]).toLocaleUpperCase();
    return Array.from(parts[0]||"U").slice(0,2).join("").toLocaleUpperCase();
  }catch{return "U";}
}
function addMessage(role,content){
  const row=document.createElement("article");row.className="nx-chat-message "+role;
  const avatar=document.createElement("div");avatar.className="nx-chat-avatar";
  if(role==="assistant"){
    const logo=document.createElement("img");logo.src="favicon.svg";logo.alt="";logo.className="nx-chat-avatar-logo";avatar.append(logo);
  }else avatar.textContent=getAccountInitials();
  const body=document.createElement("div");body.className="nx-chat-message-body";
  const text=document.createElement("div");text.className="nx-chat-message-text";text.dir="auto";text.lang="auto";text.textContent=escapeText(content);
  if(role==="assistant"){
    const name=document.createElement("div");name.className="nx-chat-message-name";name.textContent="VORZALUNE AI";
    body.append(name);
  }
  body.append(text);
  if(role==="assistant"){
    const actions=document.createElement("div");actions.className="nx-chat-message-actions";
    const copy=document.createElement("button");copy.type="button";copy.className="nx-chat-copy";copy.textContent="Copy";
    copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(content);copy.textContent="Copied";setTimeout(()=>copy.textContent="Copy",1200);}catch{copy.textContent="Copy unavailable";}});
    actions.append(copy);body.append(actions);
  }
  row.append(avatar,body);$("nxChatMessages").append(row);
}
function renderChat(){
  const conversation=activeConversation();
  $("nxChatMessages").replaceChildren();
  $("nxChatWelcome").classList.toggle("hidden",!!(conversation&&conversation.messages.length));
  if(conversation)conversation.messages.forEach(m=>addMessage(m.role,m.content));
  $("nxChatError").classList.add("hidden");
  requestAnimationFrame(()=>{$("nxChatMessages").scrollTop=$("nxChatMessages").scrollHeight;});
}
function newChat(){
  activeId=null;renderChat();renderHistory();$("nxChatInput").focus();closeSidebar();
}
function closeSidebar(){$("nxChatSidebar").classList.remove("open");}
function showError(message){$("nxChatError").textContent=message;$("nxChatError").classList.remove("hidden");}
function setBusy(value){busy=value;$("nxChatSend").disabled=value;$("nxChatInput").disabled=value;$("nxChatPlus").disabled=value;$("nxChatSend").textContent=value?"…":"↑";}
function renderAttachments(){const host=$("nxChatAttachmentPreview");host.replaceChildren();host.classList.toggle("hidden",selectedAttachments.length===0);selectedAttachments.forEach((file,index)=>{const chip=document.createElement("div");chip.className="nx-chat-attachment-chip";const icon=document.createElement("b");icon.textContent=file.type.startsWith("video/")?"▶":"▧";const name=document.createElement("span");name.textContent=file.name;name.title=file.name;const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remove "+file.name);remove.addEventListener("click",()=>{selectedAttachments.splice(index,1);renderAttachments();});chip.append(icon,name,remove);host.append(chip);});}
function addFiles(fileList,kind){const files=Array.from(fileList||[]);const valid=files.filter(file=>kind==="image"?file.type.startsWith("image/"):file.type.startsWith("video/"));if(!valid.length)return;selectedAttachments.push(...valid);renderAttachments();$("nxChatPlusMenu").classList.add("hidden");$("nxChatPlus").setAttribute("aria-expanded","false");showError("تم اختيار الملفات. رفع الصور والفيديوهات وتحليلها غير مفعّل بعد في خدمة VORZALUNE AI؛ حالياً يمكن إرسال الرسائل النصية فقط.");}
function showThinking(){
  const row=document.createElement("div");row.className="nx-chat-thinking";row.id="nxChatThinking";
  row.append("VORZALUNE AI is thinking ");for(let i=0;i<3;i++){const dot=document.createElement("i");row.append(dot);}
  $("nxChatMessages").append(row);row.scrollIntoView({block:"end"});
}
async function sendMessage(value){
  const content=value.trim();if(!content||busy)return;
  let context;try{context=readContext();context.session=await getFreshSession(context.session);}catch(error){showError(error.message);return;}
  if(!activeConversation()){
    const c={id:crypto.randomUUID(),title:content.slice(0,48),messages:[],updatedAt:Date.now()};conversations.push(c);activeId=c.id;
  }
  const conversation=activeConversation();
  conversation.messages.push({role:"user",content});
  conversation.updatedAt=Date.now();
  saveHistory();renderHistory();renderChat();
  $("nxChatInput").value="";resizeInput();
  setBusy(true);showThinking();$("nxChatError").classList.add("hidden");
  try{
    const requestChat=async token=>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),75000);try{return await fetch(NX_AI_FUNCTION,{method:"POST",headers:{"Content-Type":"application/json","apikey":NX_AI_KEY,"Authorization":"Bearer "+token},body:JSON.stringify({action:"chat",workspace_id:context.workspaceId,messages:conversation.messages.slice(-20)}),signal:controller.signal});}finally{clearTimeout(timer);}};
    let response=await requestChat(context.session.access_token);
    if(response.status===401){
      context.session=await refreshSession(context.session);
      response=await requestChat(context.session.access_token);
    }
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||data.message||"VORZALUNE AI could not answer. Please try again.");
    const answer=String(data.reply||"").trim();if(!answer)throw new Error("VORZALUNE AI returned an empty answer. Try again.");
    conversation.messages.push({role:"assistant",content:answer});conversation.updatedAt=Date.now();saveHistory();renderChat();renderHistory();
  }catch(error){
    const message=error.name==="AbortError"?"The AI service took too long to respond. Your message is saved; please try again.":(error.message||"Connection failed. Your message is saved; please try again.");
    // A failed provider request is not an assistant reply. Keep only the user's
    // message in history so a later question cannot treat an error as AI context.
    saveHistory();renderChat();showError(message);
  }finally{setBusy(false);$("nxChatInput").focus();}
}
function resizeInput(){const input=$("nxChatInput");input.style.height="auto";input.style.height=Math.min(input.scrollHeight,190)+"px";}
$("nxChatForm").addEventListener("submit",event=>{event.preventDefault();sendMessage($("nxChatInput").value);});
$("nxChatInput").addEventListener("input",resizeInput);
$("nxChatPlus").addEventListener("click",()=>{const menu=$("nxChatPlusMenu");const opening=menu.classList.contains("hidden");menu.classList.toggle("hidden",!opening);$("nxChatPlus").setAttribute("aria-expanded",String(opening));});
$("nxChatChooseImage").addEventListener("click",()=>$("nxChatImageInput").click());
$("nxChatChooseVideo").addEventListener("click",()=>$("nxChatVideoInput").click());
$("nxChatImageInput").addEventListener("change",event=>{addFiles(event.target.files,"image");event.target.value="";});
$("nxChatVideoInput").addEventListener("change",event=>{addFiles(event.target.files,"video");event.target.value="";});
document.addEventListener("click",event=>{if(!$("nxChatPlus").contains(event.target)&&!$("nxChatPlusMenu").contains(event.target)){$("nxChatPlusMenu").classList.add("hidden");$("nxChatPlus").setAttribute("aria-expanded","false");}});
$("nxChatInput").addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();$("nxChatForm").requestSubmit();}});
$("nxChatNew").addEventListener("click",newChat);
$("nxChatClearAll").addEventListener("click",deleteAllConversations);
$("nxChatMenu").addEventListener("click",()=>$("nxChatSidebar").classList.add("open"));
$("nxChatCloseSide").addEventListener("click",closeSidebar);
document.querySelectorAll("[data-prompt]").forEach(button=>button.addEventListener("click",()=>{ $("nxChatInput").value=button.dataset.prompt;$("nxChatInput").focus();resizeInput();}));
loadHistory();renderHistory();renderChat();
