import { expect, test, type APIRequestContext } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";

async function verificationTokenFor(request: APIRequestContext, email: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const search = await request.get(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    );
    if (search.ok()) {
      const body = (await search.json()) as {
        messages?: Array<{ ID: string }>;
      };
      const id = body.messages?.[0]?.ID;
      if (id) {
        const message = await request.get(`${MAILPIT}/api/v1/message/${id}`);
        const payload = (await message.json()) as { Text?: string };
        const match = payload.Text?.match(/verify-email\?token=([^\s]+)/);
        if (match?.[1]) return match[1];
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Verification email not found for ${email}`);
}

test("register, verify email, log in, show the session and log out", async ({
  page,
  request,
  context,
}) => {
  test.setTimeout(60_000);
  const suffix = Date.now().toString(36);
  const email = `e2e.${suffix}@example.com`;
  const username = `e2e_${suffix}`.slice(0, 24);
  const password = "correct horse battery";

  await page.goto("/tr/register");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Kullanıcı adı").fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="birthDate"]').fill("1990-01-01");
  const checkboxes = page.getByRole("checkbox");
  await checkboxes.nth(0).check();
  await checkboxes.nth(1).check();
  await page.getByRole("button", { name: "Hesap oluştur" }).click();

  await expect(page).toHaveURL(/\/tr\/check-email$/);

  const token = await verificationTokenFor(request, email);
  await page.goto(`/tr/verify-email?token=${encodeURIComponent(token)}`);
  await expect(page.getByText("E-posta adresin doğrulandı")).toBeVisible();

  await page.goto("/tr/login");
  await page.getByLabel("E-posta veya kullanıcı adı").fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Giriş yap", exact: true }).click();

  await expect(page).toHaveURL(/\/tr$/);
  await expect(page.getByText(username).first()).toBeVisible();

  const cookies = await context.cookies();
  const sessionCookie = cookies.find((cookie) => cookie.name === "__Host-nm_session");
  expect(sessionCookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });

  await page.goto("/tr/me");
  await expect(page.getByRole("heading", { level: 1, name: "Kontrol paneli" })).toBeVisible();

  await page.goto("/tr/me/settings");
  await page.getByLabel("Görünen ad").fill("E2E Kullanıcı");
  await page.getByLabel("Hakkında").fill("E2E test profili.");
  await page.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByText("Profilin kaydedildi.")).toBeVisible();

  await page.goto(`/tr/u/${username}`);
  await expect(page.getByRole("heading", { level: 1, name: "E2E Kullanıcı" })).toBeVisible();
  await expect(page.getByText("E2E test profili.")).toBeVisible();

  await page.goto("/tr/members");
  await page.getByPlaceholder("Kullanıcı adı veya görünen ad ara").fill(username);
  await page.getByRole("button", { name: "Ara", exact: true }).click();
  await expect(page.getByText(`@${username}`).first()).toBeVisible();

  const threadTitle = `E2E forum konusu ${suffix}`;
  await page.goto("/tr/forum/b/yazilim");
  await page.getByRole("link", { name: "Yeni konu", exact: true }).click();
  await page.getByLabel("Başlık").fill(threadTitle);
  await page.getByLabel("İçerik").fill("Bu bir **E2E** forum gönderisidir.");
  await page.getByRole("button", { name: "Konuyu aç" }).click();
  await expect(page).toHaveURL(/\/tr\/forum\/t\/[a-z0-9]+/);
  await expect(page.getByRole("heading", { level: 1, name: threadTitle })).toBeVisible();
  await page.locator('textarea[name="reply"]').fill("E2E yanıtı.");
  await page.getByRole("button", { name: "Yanıtı gönder" }).click();
  await expect(page.getByText("E2E yanıtı.")).toBeVisible();

  await page.goto(`/tr/search?q=${encodeURIComponent("E2E forum")}`);
  await expect(page.getByRole("link", { name: /E2E forum konusu/ }).first()).toBeVisible();

  const adminResponse = await page.goto("/tr/admin");
  expect(adminResponse?.status()).toBe(404);

  await page.goto("/tr");
  await page.getByRole("button", { name: "Çıkış yap" }).click();
  await expect(page).toHaveURL(/\/tr$/);
  await expect(page.getByRole("link", { name: "Giriş yap" })).toBeVisible();

  // Registering an existing email must return the same neutral response.
  await page.goto("/tr/register");
  await page.getByLabel("E-posta").fill(email);
  await page.getByLabel("Kullanıcı adı").fill(`other_${suffix}`.slice(0, 24));
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="birthDate"]').fill("1990-01-01");
  await page.getByRole("checkbox").nth(0).check();
  await page.getByRole("checkbox").nth(1).check();
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
  await expect(page).toHaveURL(/\/tr\/check-email$/);
});
