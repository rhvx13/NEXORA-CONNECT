import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");
const html = read("index.html");
const app = read("app.js");
const supabase = read("supabase.js");
const css = read("styles.css");
const failures = [];
const check = (condition, message) => { if (!condition) failures.push(message); };

const staticIds = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
const duplicates = staticIds.filter((id, index) => staticIds.indexOf(id) !== index);
check(duplicates.length === 0, "Duplicate HTML ids: " + [...new Set(duplicates)].join(", "));

const allMarkup = html + "\n" + app + "\n" + supabase;
const browserSource = html + "\n" + app + "\n" + supabase;
check(!/\beval\s*\(|\bnew\s+Function\s*\(/.test(browserSource), "Browser code must not use eval() or the Function constructor.");
check(!/\bdocument\.write\s*\(/.test(browserSource), "Browser code must not use document.write().");
check(supabase.includes('return "<td>"+nxEscape(value==null?') && supabase.includes('):value)+"</td>"'), "Database values in generic workspace tables must be escaped at the HTML sink.");
check(/nxEscape\(x\.name\)/.test(supabase) && /nxEscape\(x\.id\)/.test(supabase), "Database integration names and identifiers must be escaped before HTML insertion.");
const markupIds = new Set([...allMarkup.matchAll(/\bid=['"]([^'"]+)['"]/g)].map((match) => match[1]));
const referencedIds = [...(app + "\n" + supabase).matchAll(/getElementById\(["']([^"']+)["']\)/g)].map((match) => match[1]);
const missingIds = [...new Set(referencedIds.filter((id) => !markupIds.has(id)))];
check(missingIds.length === 0, "getElementById references without matching markup: " + missingIds.join(", "));

for (const match of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
  const resource = match[1].split("?")[0];
  if (resource.startsWith("https://") || resource.startsWith("http://") || resource.startsWith("#") || resource.startsWith("//")) continue;
  check(existsSync(resolve(process.cwd(), resource)), "Missing local HTML resource: " + resource);
}

check(/<html\b[^>]*lang=["']en["']/i.test(html), "Document language should be declared as English.");
check(/name=["']viewport["']/i.test(html), "Mobile viewport metadata is missing.");
check(/id=["\']modalBackdrop["\'][^>]*role=["\']dialog["\'][^>]*aria-modal=["\']true["\'][^>]*aria-labelledby=["\']modalTitle["\']/.test(html), "Integration dialog is missing accessible dialog semantics.");
check(/id=["\']nxAuthBackdrop["\'][^>]*>\s*<section[^>]*role=["\']dialog["\'][^>]*aria-modal=["\']true["\'][^>]*aria-labelledby=["\']nxAuthTitle["\']/.test(html), "Authentication dialog is missing accessible dialog semantics.");
check(/id=["\']mobileMenu["\'][^>]*aria-controls=["\']sidebar["\'][^>]*aria-expanded=["\']false["\']/.test(html), "Mobile navigation toggle is missing its initial expanded state and controlled region.");
check(/event.key===["\']Tab["\']/.test(app) && /modalReturnFocus/.test(app), "Integration dialog keyboard focus handling is missing.");
check(/modalReturnFocus=document\.activeElement/.test(supabase) && /getElementById\(["\']integrationName["\']\)\.focus\(\)/.test(supabase), "Editing an integration should preserve the opener focus and focus the integration name field.");
check(/event.key!==["\']Tab["\']/.test(supabase) && /nxAuthReturnFocus/.test(supabase), "Authentication dialog keyboard focus handling is missing.");
check(/let nxRefreshPromise = null/.test(supabase) && /if\(nxRefreshPromise\)return nxRefreshPromise/.test(supabase), "Authentication refresh requests are not deduplicated.");
check(/nxSession\.refresh_token!==refreshToken/.test(supabase), "Session refresh does not guard against overwriting a newer or signed-out session.");
check(/sb_publishable_[A-Za-z0-9_-]+/.test(supabase), "Expected a Supabase publishable browser key.");
const navPages = [...html.matchAll(/data-page=["']([^"']+)["']/g)].map((match) => match[1]);
const duplicateNavPages = navPages.filter((page, index) => navPages.indexOf(page) !== index);
check(duplicateNavPages.length === 0, "Navigation contains duplicate page routes: " + [...new Set(duplicateNavPages)].join(", "));
const titleMap = app.match(/const titles=\{([\s\S]*?)\};/);
const titleKeys = titleMap ? [...titleMap[1].matchAll(/(?:^|,)\s*([a-zA-Z][a-zA-Z0-9]*):\[/g)].map((match) => match[1]) : [];
const knownPages = new Set(["overview", ...titleKeys]);
const missingNavPages = [...new Set(navPages.filter((page) => !knownPages.has(page)))];
check(missingNavPages.length === 0, "Navigation routes without a page title: " + missingNavPages.join(", "));
const actionPages = [...app.matchAll(/data-go=["']([^"']+)["']/g)].map((match) => match[1]);
const missingActionPages = [...new Set(actionPages.filter((page) => !knownPages.has(page)))];
check(missingActionPages.length === 0, "In-app navigation actions target unknown pages: " + missingActionPages.join(", "));
check(navPages.includes("overview"), "Navigation must include the Overview route.");
check(/link\.setAttribute\("aria-current","page"\)/.test(app) && /link\.removeAttribute\("aria-current"\)/.test(app), "Navigation must expose exactly the active page to assistive technology.");
const browserFiles = [["index.html", html], ["app.js", app], ["supabase.js", supabase], ["styles.css", css]];
const providerOAuth = read("supabase/functions/provider-oauth/index.ts");
const notificationDispatch = read("supabase/functions/notification-dispatch/index.ts");
const monitorWorker = read("supabase/functions/monitor-integrations/index.ts");
check(/state_hash/.test(providerOAuth) && /expires_at/.test(providerOAuth) && /state_expired_or_invalid/.test(providerOAuth), "Provider OAuth must use expiring, single-use server-side state.");
check(/AES-GCM/.test(providerOAuth) && /NEXORA_OAUTH_ENCRYPTION_KEY/.test(providerOAuth), "Provider tokens must be encrypted server-side with the configured AES-GCM key.");
check(/provider_credentials/.test(providerOAuth) && /provider_connections/.test(providerOAuth), "Provider credentials and public connection metadata must use separate tables.");
check(/RESEND_API_KEY/.test(notificationDispatch) && /chat\.postMessage/.test(notificationDispatch), "External notification dispatcher must support configured email and Slack delivery.");
check(/attemptSend/.test(notificationDispatch) && /attempts: 1/.test(notificationDispatch) && /notification_deliveries/.test(notificationDispatch), "External notification delivery must record one provider attempt and avoid duplicate-prone automatic retries.");
check(/notification-dispatch/.test(monitorWorker) && /dispatchAlert\(alert\.id,/.test(monitorWorker), "Monitoring must dispatch notifications when alerts open or resolve.");
check(!/provider_credentials|NEXORA_OAUTH_ENCRYPTION_KEY|RESEND_API_KEY/.test(html + "\\n" + app + "\\n" + supabase), "Provider tokens, encryption keys, and email API keys must never appear in browser source.");
const secretPatterns = [
  ["Supabase secret key", new RegExp("sb_secret_[A-Za-z0-9_-]{12,}", "i")],
  ["service-role credential assignment", new RegExp("service_role\\s*[:=]\\s*[\\\"][^\\\"]{12,}[\\\"]", "i")],
  ["Stripe live/test secret key", new RegExp("\\bsk_(?:live|test)_[A-Za-z0-9]{16,}\\b", "i")],
  ["Stripe webhook signing secret", new RegExp("\\bwhsec_[A-Za-z0-9]{16,}\\b", "i")],
  ["GitHub personal access token", new RegExp("\\bgh[pousr]_[A-Za-z0-9_]{30,}\\b", "i")],
  ["AWS access key ID", new RegExp("\\bAKIA[0-9A-Z]{16}\\b")],
];
for (const [path, content] of browserFiles) {
  for (const [label, pattern] of secretPatterns) check(!pattern.test(content), label + " pattern found in browser file: " + path);
}
check(/const NX_KEY = ["\']sb_publishable_[A-Za-z0-9_-]+["\']/.test(supabase), "Browser Supabase configuration must use a publishable key, not a privileged secret.");


check(/function nxEscape\(s\)/.test(supabase) && /&#39;/.test(supabase) && /&quot;/.test(supabase), "Database-backed HTML output must use a five-character HTML escaping helper.");
check(/nxEscape\(value==null\?"—":typeof value==="object"\?JSON\.stringify\(value\):value\)/.test(supabase), "Workspace table cells must HTML-escape values returned by the database.");
check(/nxEscape\(x\.id\)/.test(supabase) && /nxEscape\(row\.id\)/.test(supabase) && !/nx-rerun-test|run-integration-check/.test(supabase), "Remaining action identifiers must be escaped and unavailable endpoint-check handlers must not be called.");
check(/document\.addEventListener\("submit",async e=>\{[\s\S]*?e\.target\.id!=="integrationForm"[\s\S]*?e\.stopImmediatePropagation\(\)[\s\S]*?\},true\);/.test(supabase), "Integration form persistence must intercept submit in capture phase before the demo-only handler.");
check(/if\(!nxSession\)\{nxShow\("Sign in first to save an integration\."\);nxOpen\(\);return;\}/.test(supabase), "Integration submission must require an authenticated session before writing.");
check(/event\.key==="Escape"/.test(supabase) && /event\.key!=="Tab"/.test(supabase), "Authentication dialog must support Escape and keyboard focus containment.");


check(/No recurring charge is active/.test(app), "Billing center must clearly state that no paid subscription is active.");
check(/Plan preview only/.test(app) && /nx_billing_plan_preview/.test(app), "Plan selection must remain a local preview and must not activate billing.");
check(/No invoices yet/.test(app) && /no paid transactions/i.test(app), "Billing history must not fabricate invoices or payment records.");
check(/Checkout is not configured/.test(app) && /Payment collection is disabled/.test(app), "Live checkout and payment collection must remain disabled in the prototype.");
check(!/<input[^>]*(?:card|cvc|cvv|iban)/i.test(html + app), "The frontend must not collect raw payment card or bank details.");
check(/nx-billing-plan-grid/.test(css) && /nx-billing-stat-grid/.test(css), "Billing center responsive layout styles are missing.");


check(/data-plan-preview=[^>]*aria-pressed=/.test(app), "Plan preview controls must expose their selected state to assistive technology.");
check(/setAttribute\("aria-pressed",active\?"true":"false"\)/.test(app), "Plan preview selected state must update accessibly after interaction.");
check(/id='nxBillingFeedback' role='status' aria-live='polite'/.test(app), "Billing preview feedback must be announced politely to assistive technology.");
check(/if\(plans\.some\(plan=>plan\.id===saved\)\)preview=saved/.test(app), "Unrecognized local plan-preview values must never be trusted.");
check(!/stripe\.com|paddle\.com|checkout\.sessions|payment_intent|createSubscription/i.test(app), "The static billing prototype must not initiate real payment flows.");


check(/const endpoint=new URL\(item\.base_url\)/.test(supabase), "Security review must parse saved endpoint URLs before evaluating them.");
check(/endpoint\.protocol!==["']https:["']/.test(supabase), "Security review must flag endpoints that do not use HTTPS.");
check(/endpoint\.username\|\|endpoint\.password/.test(supabase), "Security review must flag embedded endpoint credentials.");
check(/hostname===["']localhost["']/.test(supabase) && /endsWith\(["']\.internal["']\)/.test(supabase), "Security review must flag local and internal hostnames.");
check(/hostname\.includes\(["']:["']\)/.test(supabase) && /IPv4|IP address/.test(supabase), "Security review must identify literal IP-address endpoints.");
check(/owner_id:nxSession\.user\.id/.test(supabase) && /Authorization:["']Bearer /.test(supabase), "New integration records must be scoped to the signed-in user and sent with the session bearer token.");
check(/window\.matchMedia\(["']\(max-width: 700px\)["']\)/.test(app) && /aria-expanded/.test(app), "Mobile navigation must expose and update its expanded state.");
check(/@media[^{}]*max-width\s*:\s*700px/i.test(css), "Styles must include a narrow-screen layout breakpoint.");


check(/function nxValidateEndpoint\(value\)/.test(supabase), "Integration form must validate endpoint URLs before saving.");
check(/url\.protocol!==["']https:["']/.test(supabase) && /url\.username\|\|url\.password/.test(supabase), "Endpoint input validation must require HTTPS and reject embedded credentials.");
check(/url\.port&&url\.port!==["']443["']/.test(supabase) && /host\.includes\(["']:["']\)/.test(supabase), "Endpoint input validation must reject non-standard ports and literal IP addresses.");
check(/host\.endsWith\(["']\.internal["']\)/.test(supabase) && /url\.search\|\|url\.hash/.test(supabase), "Endpoint input validation must reject internal hostnames and URL query/fragment secrets.");
check(/if\(baseUrl\)nxValidateEndpoint\(baseUrl\)/.test(supabase), "Integration submission must invoke endpoint validation before saving.");


// Form-control accessibility regression checks.
const formControls = [...html.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)];
for (const match of formControls) {
  const tag = match[1].toLowerCase();
  const attrs = match[2];
  if (tag === "input" && /\btype=["']hidden["']/i.test(attrs)) continue;
  const id = attrs.match(/\bid=["']([^"']+)["']/i)?.[1];
  const hasAriaName = /\baria-label=["'][^"']+["']/i.test(attrs) || /\baria-labelledby=["'][^"']+["']/i.test(attrs);
  const hasExplicitLabel = id && (html.includes('for="' + id + '"') || html.includes("for='" + id + "'"));
  const before = match.index > 0 ? html.slice(Math.max(0, match.index - 180), match.index) : "";
  const lastLabel = before.lastIndexOf("<label");
  const wrappedByLabel = lastLabel >= 0 && before.lastIndexOf("</label>") < lastLabel;
  check(Boolean(hasAriaName || hasExplicitLabel || wrappedByLabel), "Form control" + (id ? " #" + id : "") + " must have an accessible label.");
}


const buttonTags = [...browserSource.matchAll(/<button\b([^>]*)>/gi)];
for (const [index, match] of buttonTags.entries()) {
  check(/\btype\s*=\s*["'](?:button|submit|reset)["']/i.test(match[1]), "Button #" + (index + 1) + " must declare an explicit button, submit, or reset type.");
}

if (failures.length) {
  console.error("NEXORA static integrity checks failed:");
  for (const failure of failures) console.error("- " + failure);
  process.exitCode = 1;
} else {
  console.log("NEXORA static integrity checks passed: " + staticIds.length + " static IDs, " + referencedIds.length + " DOM references, local assets present.");
}
