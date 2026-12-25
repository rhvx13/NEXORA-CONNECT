import { test, expect } from "@playwright/test";

const routes = [
  ["integrations", "Integrations"],
  ["tests", "API Tests"],
  ["security", "Security review"],
  ["events", "Events"],
  ["alerts", "Alerts"],
  ["permissions", "Permissions"],
  ["schema", "Schema Lab"],
  ["audit", "Audit log"],
  ["connections", "External connections"],
  ["notifications", "Notifications"],
  ["launch", "Security & launch"],
];

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

async function openRoute(page, route) {
  const sidebar = page.locator("#sidebar");
  const menu = page.locator("#mobileMenu");
  if (await menu.isVisible() && !(await sidebar.evaluate(element => element.classList.contains("open")))) {
    await menu.click();
  }
  await page.locator(`.nav-link[data-page="${route}"]`).click();
}

test("every workspace route opens and marks the active navigation item", async ({ page, isMobile }) => {
  for (const [route, title] of routes) {
    await openRoute(page, route, isMobile);
    await expect(page.locator("#genericPage")).toBeVisible();
    await expect(page.locator("#genericTitle")).toHaveText(title);
    await expect(page.locator(`.nav-link[data-page="${route}"]`)).toHaveAttribute("aria-current", "page");
  }
  await openRoute(page, "overview", isMobile);
  await expect(page.locator("#overviewPage")).toBeVisible();
});

test("sidebar excludes the removed help card and exposes the AI team link", async ({ page }) => {
  await expect(page.locator(".help-card")).toHaveCount(0);
  await expect(page.locator("#guideLink")).toHaveCount(0);
  await expect(page.locator("#aiTeamLink")).toHaveCount(1);
  await expect(page.locator("#aiTeamLink")).toHaveText(/Open RUVANTIR AI/);
  await expect(page.locator('.nav-link[data-page="plans"]')).toHaveCount(0);
  await expect(page.getByText("Plans & billing", { exact: true })).toHaveCount(0);
});

test("old billing bookmarks redirect to the launch checklist", async ({ page }) => {
  await page.goto("/#plans");
  await expect(page.locator("#genericTitle")).toHaveText("Security & launch");
  await expect(page.locator('.nav-link[data-page="launch"]')).toHaveAttribute("aria-current", "page");
});

test("topbar controls wrap below the breadcrumb on narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const positions = await page.evaluate(() => {
    const breadcrumb = document.querySelector(".breadcrumb").getBoundingClientRect();
    const actions = document.querySelector(".topbar-actions").getBoundingClientRect();
    return {
      breadcrumbBottom: breadcrumb.bottom,
      actionsTop: actions.top,
      actionsRight: actions.right,
      viewportWidth: document.documentElement.clientWidth,
    };
  });
  expect(positions.actionsTop).toBeGreaterThanOrEqual(positions.breadcrumbBottom - 1);
  expect(positions.actionsRight).toBeLessThanOrEqual(positions.viewportWidth + 1);
});

test("integration dialog opens, focuses its first field, and closes", async ({ page }) => {
  await page.locator("#addIntegrationBtn").scrollIntoViewIfNeeded();
  await page.locator("#addIntegrationBtn").click();
  const dialog = page.locator("#modalBackdrop");
  await expect(dialog).toBeVisible();
  await expect(page.locator("#integrationName")).toBeFocused();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
});

test("authentication dialog switches modes and can return to demo", async ({ page }) => {
  await page.locator("#nxSignIn").click();
  await expect(page.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Create your workspace account" })).toBeVisible();
  await page.getByRole("button", { name: "Continue in demo mode" }).click();
  await expect(page.locator("#nxAuthBackdrop")).not.toHaveClass(/open/);
});

test("external connections and notification pages state their real setup status", async ({ page, isMobile }) => {
  await openRoute(page, "connections", isMobile);
  await expect(page.locator("#genericTitle")).toHaveText("External connections");
  await expect(page.locator(".nx-launch-intro b")).toHaveText("Provider connection centre");
  await expect(page.getByText(/sign in required/i)).toBeVisible();
  await page.locator("#nxConnectionsSignIn").click();
  await expect(page.locator("#nxAuthBackdrop")).toHaveClass(/open/);
  await page.getByRole("button", { name: "Continue in demo mode" }).click();

  await openRoute(page, "notifications", isMobile);
  await expect(page.locator("#genericTitle")).toHaveText("Notifications");
  await expect(page.locator(".nx-launch-intro b")).toHaveText("External notification centre");
  await expect(page.getByText(/sign in required/i)).toBeVisible();
  await page.locator("#nxNotificationsSignIn").click();
  await expect(page.locator("#nxAuthBackdrop")).toHaveClass(/open/);
  await page.getByRole("button", { name: "Continue in demo mode" }).click();
});

test("mobile navigation opens and closes after route selection", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Mobile-specific navigation test");
  const menu = page.getByRole("button", { name: "Open menu" });
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await page.locator('.nav-link[data-page="connections"]').click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator("#genericTitle")).toHaveText("External connections");
});

test("every viewport has no document-level horizontal overflow across routes", async ({ page }) => {
  for (const [route] of routes) {
    await openRoute(page, route);
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dimensions.content, `Horizontal overflow on route ${route}`).toBeLessThanOrEqual(dimensions.viewport + 1);
  }
});

test("static security policy restricts scripts and external connections", async ({ page }) => {
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).toContain("base-uri 'self'");
  expect(csp).toContain("connect-src 'self' https://eedjvenirllpcwaasbjn.supabase.co");
  expect(csp).not.toContain("upgrade-insecure-requests");
  expect(await page.locator('meta[name="referrer"]').getAttribute("content")).toBe("strict-origin-when-cross-origin");
  await page.locator("#nxSignIn").click();
  await expect(page.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
  await page.getByRole("button", { name: "Continue in demo mode" }).click();
});

test("no uncaught browser exceptions during core navigation", async ({ page, isMobile }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const [route] of routes) {
    await openRoute(page, route, isMobile);
  }
  expect(errors).toEqual([]);
});
