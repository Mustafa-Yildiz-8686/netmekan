import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

async function expectNoSeriousA11yViolations(page: import("@playwright/test").Page) {
  // Let client navigation / hydration settle before axe injects its script.
  await page.waitForLoadState("load");
  await page.waitForTimeout(300);
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(blocking).toEqual([]);
}

test("home page renders the shell and a single h1", async ({ page }) => {
  const response = await page.goto("/tr");
  expect(response?.ok()).toBe(true);

  await expect(page.getByRole("heading", { level: 1 })).toContainText("netmekan");
  await expect(page.getByRole("heading", { level: 2, name: "Servis durumu" })).toBeVisible();
});

test("root redirects to a negotiated locale", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/tr$|\/en$/);
});

test("language switcher preserves the current route", async ({ page }) => {
  await page.goto("/tr/about");
  await expect(page.getByRole("heading", { level: 1, name: "Hakkımızda" })).toBeVisible();

  await page.getByRole("button", { name: "EN English" }).click();

  await expect(page).toHaveURL(/\/en\/about$/);
  await expect(page.getByRole("heading", { level: 1, name: "About" })).toBeVisible();
});

test("theme preference is applied before interaction", async ({ context, page }) => {
  await context.addCookies([
    {
      name: "nm_mode",
      value: "dark",
      url: "http://localhost:3000",
      sameSite: "Lax",
    },
  ]);

  await page.goto("/tr");
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");

  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(background).toBe("rgb(11, 18, 32)");
});

test("contact form is enabled", async ({ page }) => {
  await page.goto("/tr/contact");
  await expect(page.getByLabel("Adın")).toBeVisible();
  await expect(page.getByLabel("E-posta adresin")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mesajı gönder" })).toBeEnabled();
});

test("static pages render in Turkish and English", async ({ page }) => {
  const routes = [
    "",
    "/about",
    "/contact",
    "/rules",
    "/privacy",
    "/terms",
    "/cookies",
    "/accessibility",
    "/credits",
    "/faq",
    "/security",
    "/status",
    "/how-its-built",
    "/legal/5651",
  ];

  for (const locale of ["tr", "en"]) {
    for (const route of routes) {
      const response = await page.goto(`/${locale}${route}`);
      expect(response?.ok(), `${locale}${route} should return 200`).toBe(true);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
  }
});

test("all shell and static pages pass axe", async ({ page }) => {
  test.setTimeout(180_000);
  const routes = [
    "/tr",
    "/tr/about",
    "/tr/contact",
    "/tr/privacy",
    "/tr/status",
    "/tr/dev/ui",
    "/tr/login",
    "/tr/register",
    "/tr/forgot-password",
    "/tr/verify-email",
    "/tr/me/sessions",
    "/tr/me/security",
    "/tr/me",
    "/tr/members",
    "/tr/u/owner",
    "/tr/forum",
    "/tr/forum/b/yazilim",
    "/tr/forum/new",
    "/tr/search",
    "/tr/notifications",
    "/tr/me/notifications",
    "/tr/legal/5651",
    "/en",
    "/en/faq",
    "/tr/nope",
  ];

  for (const route of routes) {
    await page.goto(route);
    await expectNoSeriousA11yViolations(page);
  }
});

test("skip link is the first keyboard stop and reaches main content", async ({ page }) => {
  await page.goto("/tr");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "İçeriğe geç" });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

test("404 keeps the locale and returns a real 404 status", async ({ page }) => {
  const response = await page.goto("/tr/nope");
  expect(response?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await expect(page.getByRole("heading", { level: 1, name: "Burada bir şey yok" })).toBeVisible();
});

test("security headers are enforced and PWA routes exist", async ({ request }) => {
  const response = await request.get("/tr");
  const headers = response.headers();
  expect(headers["content-security-policy"]).toContain("script-src");
  expect(headers["content-security-policy-report-only"]).toBeUndefined();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toContain("geolocation=()");

  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  expect(await manifest.text()).toContain('"name":"netmekan"');

  const securityTxt = await request.get("/.well-known/security.txt");
  expect(securityTxt.ok()).toBe(true);
  expect(await securityTxt.text()).toContain("Contact:");
});

test("web health endpoint answers as JSON", async ({ request }) => {
  const response = await request.get("/healthz");
  expect(response.ok()).toBe(true);
  const body: unknown = await response.json();
  expect(body).toMatchObject({ status: "ok", service: "web" });
});
