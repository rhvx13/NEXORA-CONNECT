import { test, expect } from "@playwright/test";

const SUPABASE = "https://eedjvenirllpcwaasbjn.supabase.co";

// Smoke test: load the page, open the auth dialog, sign in, add an integration
// with an HTTPS health endpoint, and confirm there are no console errors or
// CSP violations. Supabase is mocked with page.route so the test needs no
// credentials and never writes to the real project.
test("smoke: sign in, add an HTTPS integration, no console or CSP errors", async ({ page }) => {
  const errors = [];
  const unexpected = [];
  const integrations = [];

  page.on("pageerror", error => errors.push("pageerror: " + error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push("console: " + message.text());
  });
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", event => {
      window.__cspViolations.push(event.violatedDirective + " " + event.blockedURI);
    });
  });

  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "access-control-expose-headers": "content-range",
    "content-type": "application/json",
  };

  await page.route(SUPABASE + "/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: cors, body: "" });

    const json = (status, body, extra = {}) =>
      route.fulfill({ status, headers: { ...cors, ...extra }, body: JSON.stringify(body) });

    if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      return json(200, {
        access_token: "smoke-access-token",
        refresh_token: "smoke-refresh-token",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: "00000000-0000-0000-0000-000000000001", email: "smoke@example.com" },
      });
    }
    if (url.pathname === "/rest/v1/workspaces") {
      return json(200, [{ id: "ws-smoke", name: "Smoke Workspace", slug: "smoke-workspace" }]);
    }
    if (url.pathname === "/rest/v1/integrations" && method === "GET") {
      return json(200, integrations);
    }
    if (url.pathname === "/rest/v1/integrations" && method === "POST") {
      const body = JSON.parse(request.postData() || "{}");
      const saved = {
        ...body,
        id: "int-smoke-1",
        status: "unknown",
        created_at: new Date().toISOString(),
        monitor_enabled: Boolean(body.monitor_enabled),
        monitor_interval_minutes: body.monitor_interval_minutes || 15,
        alert_after_failures: body.alert_after_failures || 2,
      };
      integrations.unshift(saved);
      return json(201, [saved]);
    }
    if (url.pathname === "/rest/v1/integration_checks") return json(200, []);
    if (url.pathname === "/rest/v1/integration_events" || url.pathname === "/rest/v1/integration_alerts") {
      const count = request.headers()["prefer"] === "count=exact";
      return json(200, [], count ? { "content-range": "*/0" } : {});
    }
    unexpected.push(method + " " + url.pathname);
    return json(200, []);
  });

  await page.goto("/");
  await expect(page.locator("#overviewPage")).toBeVisible();

  await page.locator("#nxSignIn").click();
  await expect(page.locator("#nxAuthBackdrop")).toHaveClass(/open/);
  await page.locator("#nxEmail").fill("smoke@example.com");
  await page.locator("#nxPassword").fill("SmokePass123!");
  await page.locator("#nxAuthSubmit").click();

  await expect(page.locator("#nxAuthBackdrop")).not.toHaveClass(/open/);
  await expect(page.locator("#nxSignOut")).toBeVisible();
  await expect(page.locator("#nxWorkspaceSelect")).toBeVisible();
  await expect(page.locator(".workspace-switch b")).toHaveText("Smoke Workspace");
  const accountHeader = await page.evaluate(() => {
    const selectors = [
      "#nxAuthUser",
      "#nxWorkspaceSelect",
      "#nxCreateWorkspace",
      "#nxSignIn",
      "#nxSignOut",
      ".topbar-actions .icon-button",
      ".topbar-actions .top-avatar",
    ];
    const items = selectors.flatMap(selector =>
      [...document.querySelectorAll(selector)]
        .filter(element => {
          const box = element.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== "hidden";
        })
        .map(element => ({ selector, box: element.getBoundingClientRect() })),
    );
    const overlaps = [];
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i].box;
        const b = items[j].box;
        const intersects = a.left < b.right - 1 && a.right > b.left + 1 &&
          a.top < b.bottom - 1 && a.bottom > b.top + 1;
        if (intersects) overlaps.push(items[i].selector + " overlaps " + items[j].selector);
      }
    }
    const outside = items
      .filter(item => item.box.left < -1 || item.box.right > document.documentElement.clientWidth + 1)
      .map(item => item.selector);
    return { overlaps, outside };
  });
  expect(accountHeader.overlaps).toEqual([]);
  expect(accountHeader.outside).toEqual([]);

  await page.locator("#addIntegrationBtn").click();
  await page.locator("#integrationName").fill("Smoke Health Check");
  const endpointInput = page.locator("#integrationEndpoint");
  await endpointInput.click();
  await endpointInput.fill("https://httpbin.org/status/200");
  await expect(page.locator("#integrationName")).toHaveValue("Smoke Health Check");
  await expect(endpointInput).toHaveValue("https://httpbin.org/status/200");
  await page.locator("#integrationForm button[type=submit]").click();

  await expect(page.locator("#integrationRows")).toContainText("Smoke Health Check");
  await expect(page.locator("#integrationRows")).toContainText("Unavailable · secure egress");

  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(errors).toEqual([]);
  expect(unexpected).toEqual([]);
});
