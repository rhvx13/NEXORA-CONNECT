import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push("console: " + m.text()); });
const results = [];
const csp = await page.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded" });
const meta = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content").catch(() => null);
await page.locator("#nxSignIn").click();
const heading = await page.getByRole("heading", { name: "Sign in to your workspace" }).count();
await page.getByRole("button", { name: "Continue in demo mode" }).click();
await page.waitForTimeout(400);
const toastOpen = await page.locator("#nxAuthBackdrop").evaluate(el => el.classList.contains("open")).catch(() => null);
const toastMsg = await page.locator("#nxAuthMessage").textContent().catch(() => null);
const routes = ["integrations","tests","security","events","alerts","permissions","schema","audit","connections","notifications","plans","launch"];
const routeCheck = [];
for (const r of routes) {
  await page.locator(`.nav-link[data-page="${r}"]`).click();
  await page.waitForTimeout(120);
  const title = await page.locator("#genericTitle").textContent().catch(() => null);
  routeCheck.push([r, title]);
}
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const uncaught = errors.length;
await browser.close();
console.log(JSON.stringify({ http: csp ? "csp-meta-present" : "NO META CSP", csp: meta, headingOpenOnSignIn: heading, dialogClosedAfterDemo: toastOpen, dialogMessage: toastMsg, routes: routeCheck, overflowPx: overflow, pageErrors: uncaught, errorList: errors.slice(0, 5) }, null, 1));
