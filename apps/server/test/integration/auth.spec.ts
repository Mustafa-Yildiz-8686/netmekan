import { execFileSync } from "node:child_process";
import path from "node:path";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { ValkeyContainer, type StartedValkeyContainer } from "@testcontainers/valkey";
import { Test } from "@nestjs/testing";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import fastifyCookie from "@fastify/cookie";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppModule } from "../../src/app.module.js";
import { MailService } from "../../src/core/mail/mail.service.js";
import { ValkeyService } from "../../src/core/valkey/valkey.service.js";
import { PrismaService } from "../../src/core/database/prisma.service.js";
import { MergeGame } from "@netmekan/games";
import { createHmac } from "node:crypto";
import { WalletService } from "../../src/modules/market/points.service.js";

const ORIGIN = "http://localhost:3000";

describe("identity flow with real Postgres and Valkey", () => {
  let postgres: StartedPostgreSqlContainer;
  let valkey: StartedValkeyContainer;
  let app: NestFastifyApplication;

  const mail = {
    sendVerification: vi.fn().mockResolvedValue(undefined),
    sendPasswordReset: vi.fn().mockResolvedValue(undefined),
    sendAccountExists: vi.fn().mockResolvedValue(undefined),
    sendPasswordChanged: vi.fn().mockResolvedValue(undefined),
    sendWelcome: vi.fn().mockResolvedValue(undefined),
    sendEmailChangeConfirm: vi.fn().mockResolvedValue(undefined),
    sendEmailChangeNotice: vi.fn().mockResolvedValue(undefined),
    sendEmailChanged: vi.fn().mockResolvedValue(undefined),
    sendNewDeviceLogin: vi.fn().mockResolvedValue(undefined),
    sendDataExport: vi.fn().mockResolvedValue(undefined),
    sendAccountDeletionScheduled: vi.fn().mockResolvedValue(undefined),
    sendAccountDeletionCancelled: vi.fn().mockResolvedValue(undefined),
    sendMfaChanged: vi.fn().mockResolvedValue(undefined),
    sendContactMessage: vi.fn().mockResolvedValue(undefined),
    sendNewsletterConfirmation: vi.fn().mockResolvedValue(undefined),
    sendNewsletterWelcome: vi.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    postgres = await new PostgreSqlContainer("postgres:18-alpine").start();
    valkey = await new ValkeyContainer("valkey/valkey:8-alpine").start();

    process.env.DATABASE_URL = postgres.getConnectionUri();
    process.env.VALKEY_URL = valkey.getConnectionUrl();

    const repoRoot = path.resolve(process.cwd(), "../..");
    execFileSync("pnpm", ["--filter", "@netmekan/db", "exec", "prisma", "migrate", "deploy"], {
      cwd: repoRoot,
      env: { ...process.env, DATABASE_URL: postgres.getConnectionUri() },
      stdio: "pipe",
    });
    execFileSync("pnpm", ["--filter", "@netmekan/db", "seed"], {
      cwd: repoRoot,
      env: { ...process.env, DATABASE_URL: postgres.getConnectionUri() },
      stdio: "pipe",
    });

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService)
      .useValue(mail)
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.register(fastifyCookie);
    app.setGlobalPrefix("api/v1");
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
    await valkey?.stop();
    await postgres?.stop();
  });

  beforeEach(async () => {
    // Rate limits are per IP; injected requests share one address.
    await app.get(ValkeyService).connection.flushdb();
  });

  it("registers, verifies email, logs in, checks the session and logs out with CSRF", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "flow@example.com",
        username: "flowuser",
        password: "correct horse battery",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);
    expect(mail.sendVerification).toHaveBeenCalledTimes(1);

    const verifyToken = mail.sendVerification.mock.calls[0]?.[3] as string;
    const verify = await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: verifyToken },
    });
    expect(verify.statusCode).toBe(200);

    const secondVerify = await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: verifyToken },
    });
    expect(secondVerify.statusCode).toBe(400);

    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        identifier: "flow@example.com",
        password: "correct horse battery",
        rememberMe: true,
      },
    });
    expect(login.statusCode).toBe(200);
    const loginBody = login.json() as { csrfToken: string };
    const setCookie = login.headers["set-cookie"];
    const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ""];
    const sessionCookie = cookies.find((cookie) => cookie.startsWith("__Host-nm_session="));
    const csrfCookie = cookies.find((cookie) => cookie.startsWith("__Host-nm_csrf="));
    expect(sessionCookie).toContain("HttpOnly");
    expect(sessionCookie).toContain("Secure");
    expect(sessionCookie).toContain("SameSite=Lax");
    expect(sessionCookie).toContain("Path=/");
    expect(csrfCookie).toBeDefined();

    const cookieHeader = cookies.map((cookie) => cookie.split(";")[0]).join("; ");

    const session = await app.inject({
      method: "GET",
      url: "/api/v1/auth/session",
      headers: { cookie: cookieHeader },
    });
    expect(session.statusCode).toBe(200);
    expect(session.json()).toMatchObject({
      user: { username: "flowuser", emailVerified: true },
    });

    const withoutCsrf = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: { cookie: cookieHeader, origin: ORIGIN },
    });
    expect(withoutCsrf.statusCode).toBe(403);

    const logout = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: {
        cookie: cookieHeader,
        origin: ORIGIN,
        "x-csrf-token": loginBody.csrfToken,
      },
    });
    expect(logout.statusCode).toBe(204);
  });

  it("rejects under-18 and cross-origin requests, and neutralises duplicate emails", async () => {
    const base = {
      email: "neutral@example.com",
      username: "neutraluser",
      password: "correct horse battery",
      acceptTerms: true,
      acknowledgePrivacy: true,
      newsletter: false,
      locale: "tr" as const,
      turnstileToken: "dev-bypass",
      startedAt: Date.now() - 5_000,
    };

    const underage = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { ...base, birthDate: "2015-01-01" },
    });
    expect(underage.statusCode).toBe(400);
    expect(underage.json()).toMatchObject({ code: "auth.underage" });

    const crossOrigin = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: "https://evil.example", "content-type": "application/json" },
      payload: { ...base, birthDate: "1990-01-01" },
    });
    expect(crossOrigin.statusCode).toBe(403);

    const first = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { ...base, birthDate: "1990-01-01" },
    });
    expect(first.statusCode).toBe(200);

    const duplicate = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { ...base, username: "neutraltwo", birthDate: "1990-01-01" },
    });
    expect(duplicate.statusCode).toBe(200);
    expect(duplicate.json()).toMatchObject({ message: "verification_sent" });
    expect(mail.sendAccountExists).toHaveBeenCalledWith("neutral@example.com", "neutraluser", "tr");
  });

  it("resets a password, revokes old sessions and rejects the old password", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "reset@example.com",
        username: "resetuser",
        password: "old password 123",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);

    const verifyToken = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: verifyToken },
    });

    const firstLogin = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "resetuser", password: "old password 123", rememberMe: false },
    });
    expect(firstLogin.statusCode).toBe(200);
    const firstCookies = firstLogin.headers["set-cookie"];
    const cookieHeader = (Array.isArray(firstCookies) ? firstCookies : [firstCookies ?? ""])
      .map((cookie) => cookie.split(";")[0])
      .join("; ");

    const forgot = await app.inject({
      method: "POST",
      url: "/api/v1/auth/password/forgot",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { email: "reset@example.com", locale: "en" },
    });
    expect(forgot.statusCode).toBe(200);
    const resetToken = mail.sendPasswordReset.mock.calls.at(-1)?.[3] as string;

    const reset = await app.inject({
      method: "POST",
      url: "/api/v1/auth/password/reset",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: resetToken, password: "new password 456" },
    });
    expect(reset.statusCode).toBe(200);

    const oldSession = await app.inject({
      method: "GET",
      url: "/api/v1/auth/session",
      headers: { cookie: cookieHeader },
    });
    expect(oldSession.json()).toMatchObject({ user: null });

    const oldPassword = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "resetuser", password: "old password 123", rememberMe: false },
    });
    expect(oldPassword.statusCode).toBe(401);

    const newPassword = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "resetuser", password: "new password 456", rememberMe: false },
    });
    expect(newPassword.statusCode).toBe(200);
  });

  it("enables TOTP, requires it at login, accepts a recovery code once and rejects replay", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "mfa@example.com",
        username: "mfauser",
        password: "mfa password 123",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);
    const verifyToken = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: verifyToken },
    });

    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "mfauser", password: "mfa password 123", rememberMe: false },
    });
    expect(login.statusCode).toBe(200);
    expect(mail.sendNewDeviceLogin).toHaveBeenCalled();
    const loginBody = login.json() as { csrfToken: string };
    const cookies = (
      Array.isArray(login.headers["set-cookie"])
        ? login.headers["set-cookie"]
        : [login.headers["set-cookie"] ?? ""]
    ) as string[];
    const cookieHeader = cookies.map((cookie) => cookie.split(";")[0]).join("; ");

    const setup = await app.inject({
      method: "POST",
      url: "/api/v1/me/mfa/totp/setup",
      headers: {
        cookie: cookieHeader,
        origin: ORIGIN,
        "x-csrf-token": loginBody.csrfToken,
        "content-type": "application/json",
      },
      payload: {},
    });
    expect(setup.statusCode).toBe(200);
    const { secret } = setup.json() as { secret: string };

    const { generate } = await import("otplib");
    const enableCode = await generate({ secret });
    const enable = await app.inject({
      method: "POST",
      url: "/api/v1/me/mfa/totp/enable",
      headers: {
        cookie: cookieHeader,
        origin: ORIGIN,
        "x-csrf-token": loginBody.csrfToken,
        "content-type": "application/json",
      },
      payload: { code: enableCode },
    });
    expect(enable.statusCode).toBe(200);
    const { recoveryCodes } = enable.json() as { recoveryCodes: string[] };
    expect(recoveryCodes).toHaveLength(10);

    const secondLogin = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "mfauser", password: "mfa password 123", rememberMe: false },
    });
    expect(secondLogin.statusCode).toBe(200);
    expect(secondLogin.json()).toMatchObject({ mfaRequired: true });
    const pendingCookies = (
      Array.isArray(secondLogin.headers["set-cookie"])
        ? secondLogin.headers["set-cookie"]
        : [secondLogin.headers["set-cookie"] ?? ""]
    ) as string[];
    const pendingCookieHeader = pendingCookies.map((cookie) => cookie.split(";")[0]).join("; ");
    const pendingCsrf = (secondLogin.json() as { csrfToken: string }).csrfToken;

    const pendingSession = await app.inject({
      method: "GET",
      url: "/api/v1/auth/session",
      headers: { cookie: pendingCookieHeader },
    });
    expect(pendingSession.json()).toMatchObject({ user: null, mfaRequired: true });

    const wrongCode = await app.inject({
      method: "POST",
      url: "/api/v1/auth/mfa/verify",
      headers: {
        cookie: pendingCookieHeader,
        origin: ORIGIN,
        "x-csrf-token": pendingCsrf,
        "content-type": "application/json",
      },
      payload: { code: "000000" },
    });
    expect(wrongCode.statusCode).toBe(401);

    const recovery = recoveryCodes[0]!;
    const recoveryVerify = await app.inject({
      method: "POST",
      url: "/api/v1/auth/mfa/verify",
      headers: {
        cookie: pendingCookieHeader,
        origin: ORIGIN,
        "x-csrf-token": pendingCsrf,
        "content-type": "application/json",
      },
      payload: { code: recovery },
    });
    expect(recoveryVerify.statusCode).toBe(200);
    expect(recoveryVerify.json()).toMatchObject({ user: { username: "mfauser" } });

    const replay = await app.inject({
      method: "POST",
      url: "/api/v1/auth/mfa/verify",
      headers: {
        cookie: pendingCookieHeader,
        origin: ORIGIN,
        "x-csrf-token": pendingCsrf,
        "content-type": "application/json",
      },
      payload: { code: recovery },
    });
    expect(replay.statusCode).toBe(401);
  });

  it("changes email with confirmation, reserves the old username and cancels deletion on login", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "lifecycle@example.com",
        username: "lifecycleuser",
        password: "lifecycle pass 123",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);
    const verifyToken = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: verifyToken },
    });

    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "lifecycleuser", password: "lifecycle pass 123", rememberMe: false },
    });
    const { csrfToken } = login.json() as { csrfToken: string };
    const cookies = (
      Array.isArray(login.headers["set-cookie"])
        ? login.headers["set-cookie"]
        : [login.headers["set-cookie"] ?? ""]
    ) as string[];
    const cookieHeader = cookies.map((cookie) => cookie.split(";")[0]).join("; ");
    const headers = {
      cookie: cookieHeader,
      origin: ORIGIN,
      "x-csrf-token": csrfToken,
      "content-type": "application/json",
    };

    const requestEmailChange = await app.inject({
      method: "POST",
      url: "/api/v1/me/email/change",
      headers,
      payload: { newEmail: "lifecycle-new@example.com", password: "lifecycle pass 123" },
    });
    expect(requestEmailChange.statusCode).toBe(200);
    const changeToken = mail.sendEmailChangeConfirm.mock.calls.at(-1)?.[3] as string;

    const confirm = await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/change/confirm",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: changeToken },
    });
    expect(confirm.statusCode).toBe(200);

    const oldSession = await app.inject({
      method: "GET",
      url: "/api/v1/auth/session",
      headers: { cookie: cookieHeader },
    });
    expect(oldSession.json()).toMatchObject({ user: null });

    const relogin = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        identifier: "lifecycle-new@example.com",
        password: "lifecycle pass 123",
        rememberMe: false,
      },
    });
    expect(relogin.statusCode).toBe(200);
    const reloginBody = relogin.json() as { csrfToken: string };
    const reloginCookies = (
      Array.isArray(relogin.headers["set-cookie"])
        ? relogin.headers["set-cookie"]
        : [relogin.headers["set-cookie"] ?? ""]
    ) as string[];
    const reloginCookieHeader = reloginCookies.map((cookie) => cookie.split(";")[0]).join("; ");
    const reloginHeaders = {
      cookie: reloginCookieHeader,
      origin: ORIGIN,
      "x-csrf-token": reloginBody.csrfToken,
      "content-type": "application/json",
    };

    const usernameChange = await app.inject({
      method: "POST",
      url: "/api/v1/me/username/change",
      headers: reloginHeaders,
      payload: { username: "lifecycleuser2", password: "lifecycle pass 123" },
    });
    expect(usernameChange.statusCode).toBe(200);

    const oldName = await app.inject({
      method: "GET",
      url: "/api/v1/users/check-username?u=lifecycleuser",
    });
    expect(oldName.json()).toMatchObject({ available: false, reason: "reserved" });

    const deletion = await app.inject({
      method: "POST",
      url: "/api/v1/me/delete",
      headers: reloginHeaders,
      payload: { password: "lifecycle pass 123", confirmation: "DELETE" },
    });
    expect(deletion.statusCode).toBe(200);

    const cancelled = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        identifier: "lifecycle-new@example.com",
        password: "lifecycle pass 123",
        rememberMe: false,
      },
    });
    expect(cancelled.statusCode).toBe(200);
    expect(mail.sendAccountDeletionCancelled).toHaveBeenCalled();
  });

  it("demands CAPTCHA after repeated failures and rotates the session on login", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "captcha@example.com",
        username: "captchauser",
        password: "captcha pass 123",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);
    const verifyToken = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: verifyToken },
    });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const failed = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: "captchauser", password: "wrong password", rememberMe: false },
      });
      expect(failed.statusCode).toBe(401);
    }

    const withoutCaptcha = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "captchauser", password: "captcha pass 123", rememberMe: false },
    });
    expect(withoutCaptcha.statusCode).toBe(400);
    expect(withoutCaptcha.json()).toMatchObject({ code: "auth.captcha_failed" });

    const withCaptcha = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        identifier: "captchauser",
        password: "captcha pass 123",
        rememberMe: false,
        turnstileToken: "dev-bypass",
      },
    });
    expect(withCaptcha.statusCode).toBe(200);

    const oldCookies = (
      Array.isArray(withCaptcha.headers["set-cookie"])
        ? withCaptcha.headers["set-cookie"]
        : [withCaptcha.headers["set-cookie"] ?? ""]
    ) as string[];
    const oldCookieHeader = oldCookies.map((cookie) => cookie.split(";")[0]).join("; ");

    // A second login with the old cookie must revoke that token, not reuse it.
    await app.get(ValkeyService).connection.flushdb();
    const second = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        cookie: oldCookieHeader,
        "x-csrf-token": (withCaptcha.json() as { csrfToken: string }).csrfToken,
      },
      payload: { identifier: "captchauser", password: "captcha pass 123", rememberMe: false },
    });
    expect(second.statusCode).toBe(200);

    const oldSession = await app.inject({
      method: "GET",
      url: "/api/v1/auth/session",
      headers: { cookie: oldCookieHeader },
    });
    expect(oldSession.json()).toMatchObject({ user: null });
  });

  it("enforces profile privacy, follows and blocks at the API boundary", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "profile pass 123",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "profile pass 123", rememberMe: false },
      });
      expect(login.statusCode).toBe(200);
      const body = login.json() as { user: { id: string }; csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      const cookie = cookies.map((value) => value.split(";")[0]).join("; ");
      return {
        id: body.user.id,
        headers: { cookie, origin: ORIGIN, "x-csrf-token": body.csrfToken },
      };
    }

    const alice = await createUser("alice@example.com", "aliceuser");
    const bob = await createUser("bob@example.com", "bobuser");

    const update = await app.inject({
      method: "PATCH",
      url: "/api/v1/me/profile",
      headers: alice.headers,
      payload: { displayName: "Alice", bio: "Merhaba", website: "https://example.com" },
    });
    expect(update.statusCode).toBe(200);
    expect(update.json()).toMatchObject({ displayName: "Alice", bio: "Merhaba" });

    const follow = await app.inject({
      method: "POST",
      url: `/api/v1/users/${alice.id}/follow`,
      headers: bob.headers,
    });
    expect(follow.statusCode).toBe(200);

    const profile = await app.inject({ method: "GET", url: "/api/v1/users/aliceuser" });
    expect(profile.json()).toMatchObject({
      stats: { followers: 1 },
      viewer: { isFollowing: false, canDm: true },
    });

    const block = await app.inject({
      method: "POST",
      url: `/api/v1/users/${bob.id}/block`,
      headers: alice.headers,
    });
    expect(block.statusCode).toBe(200);

    const hidden = await app.inject({
      method: "GET",
      url: "/api/v1/users/aliceuser",
      headers: { cookie: bob.headers.cookie },
    });
    expect(hidden.statusCode).toBe(404);

    const blockedFollow = await app.inject({
      method: "POST",
      url: `/api/v1/users/${alice.id}/follow`,
      headers: bob.headers,
    });
    expect(blockedFollow.statusCode).toBe(403);

    const unblock = await app.inject({
      method: "DELETE",
      url: `/api/v1/users/${bob.id}/block`,
      headers: alice.headers,
    });
    expect(unblock.statusCode).toBe(200);

    const visible = await app.inject({
      method: "GET",
      url: "/api/v1/users/aliceuser",
      headers: { cookie: bob.headers.cookie },
    });
    expect(visible.statusCode).toBe(200);

    const privacy = await app.inject({
      method: "PATCH",
      url: "/api/v1/me/profile",
      headers: alice.headers,
      payload: { profileVisible: false, hideFromSearch: true },
    });
    expect(privacy.statusCode).toBe(200);

    const anonymous = await app.inject({ method: "GET", url: "/api/v1/users/aliceuser" });
    expect(anonymous.statusCode).toBe(404);

    const members = await app.inject({
      method: "GET",
      url: "/api/v1/members?q=alice",
    });
    expect(members.json()).toMatchObject({ items: [] });
  });

  it("creates threads, replies, polls and search results through the forum API", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "forum@example.com",
        username: "forumuser",
        password: "forum pass 123",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);
    const verifyToken = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: verifyToken },
    });
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "forumuser", password: "forum pass 123", rememberMe: false },
    });
    expect(login.statusCode).toBe(200);
    const body = login.json() as { csrfToken: string };
    const cookies = (
      Array.isArray(login.headers["set-cookie"])
        ? login.headers["set-cookie"]
        : [login.headers["set-cookie"] ?? ""]
    ) as string[];
    const headers = {
      cookie: cookies.map((value) => value.split(";")[0]).join("; "),
      origin: ORIGIN,
      "x-csrf-token": body.csrfToken,
      "content-type": "application/json",
    };

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/forum/threads",
      headers,
      payload: {
        boardSlug: "yazilim",
        title: "Forum entegrasyon testi",
        bodyMd: "Merhaba **dünya**, bu bir @owner bahsidir.",
        tags: ["test"],
        poll: {
          question: "Hangisi?",
          options: ["Bir", "İki"],
          isMultiple: false,
          isAnonymous: false,
        },
      },
    });
    expect(created.statusCode).toBe(200);
    const thread = created.json() as { publicId: string; held: boolean };
    expect(thread.held).toBe(false);

    const board = await app.inject({ method: "GET", url: "/api/v1/forum/boards/yazilim" });
    expect(board.json()).toMatchObject({ items: [{ publicId: thread.publicId }] });

    const detail = await app.inject({
      method: "GET",
      url: `/api/v1/forum/threads/${thread.publicId}`,
      headers: { cookie: headers.cookie },
    });
    expect(detail.statusCode).toBe(200);
    const detailBody = detail.json() as {
      posts: Array<{ id: string; bodyHtml: string }>;
      poll: { id: string; options: Array<{ id: string }> };
    };
    expect(detailBody.posts).toHaveLength(1);
    expect(detailBody.posts[0]?.bodyHtml).toContain("<strong>dünya</strong>");
    expect(detailBody.poll.options).toHaveLength(2);

    const reply = await app.inject({
      method: "POST",
      url: `/api/v1/forum/threads/${thread.publicId}/posts`,
      headers,
      payload: { bodyMd: "Bu bir yanıt." },
    });
    expect(reply.statusCode).toBe(200);

    const postId = detailBody.posts[0]!.id;
    const reaction = await app.inject({
      method: "POST",
      url: "/api/v1/reactions",
      headers,
      payload: { targetType: "post", targetId: postId, kind: "like" },
    });
    expect(reaction.json()).toMatchObject({ reacted: true, count: 1 });
    const again = await app.inject({
      method: "POST",
      url: "/api/v1/reactions",
      headers,
      payload: { targetType: "post", targetId: postId, kind: "like" },
    });
    expect(again.json()).toMatchObject({ reacted: true, count: 1 });

    const pollId = detailBody.poll.id;
    const firstOption = detailBody.poll.options[0]!.id;
    const secondOption = detailBody.poll.options[1]!.id;
    await app.inject({
      method: "POST",
      url: `/api/v1/polls/${pollId}/vote`,
      headers,
      payload: { optionIds: [firstOption] },
    });
    const secondVote = await app.inject({
      method: "POST",
      url: `/api/v1/polls/${pollId}/vote`,
      headers,
      payload: { optionIds: [secondOption] },
    });
    expect(secondVote.json()).toMatchObject({
      totalVotes: 1,
      options: [{ voteCount: 0 }, { voteCount: 1 }],
    });

    const search = await app.inject({
      method: "GET",
      url: "/api/v1/search?q=entegrasyon&type=threads",
    });
    expect(search.statusCode).toBe(200);
    expect(search.json()).toMatchObject({ threads: [{ publicId: thread.publicId }] });

    const held = await app.inject({
      method: "POST",
      url: "/api/v1/forum/threads",
      headers,
      payload: {
        boardSlug: "yazilim",
        title: "Bağlantı içeren ilk gönderi",
        bodyMd: "https://example.com/held",
        tags: [],
      },
    });
    expect(held.json()).toMatchObject({ held: true });
    const heldId = (held.json() as { publicId: string }).publicId;
    const boardAfterHold = await app.inject({
      method: "GET",
      url: "/api/v1/forum/boards/yazilim",
    });
    expect(
      (boardAfterHold.json() as { items: Array<{ publicId: string }> }).items.some(
        (item) => item.publicId === heldId,
      ),
    ).toBe(false);

    const turkish = await app.inject({
      method: "POST",
      url: "/api/v1/forum/threads",
      headers,
      payload: {
        boardSlug: "kitap",
        title: "İstanbul kitapları üzerine",
        bodyMd: "Şehir ve edebiyat.",
        tags: [],
      },
    });
    expect(turkish.statusCode).toBe(200);
    const turkishSearch = await app.inject({
      method: "GET",
      url: "/api/v1/search?q=ISTANBUL&type=threads",
    });
    expect(turkishSearch.statusCode).toBe(200);
    expect(
      (turkishSearch.json() as { threads: Array<{ title: string }> }).threads.some((item) =>
        item.title.includes("İstanbul"),
      ),
    ).toBe(true);
  });

  it("creates and filters notifications for replies, reactions, follows and blocks", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "notify pass 123",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "notify pass 123", rememberMe: false },
      });
      const body = login.json() as { user: { id: string }; csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      return {
        id: body.user.id,
        headers: {
          cookie: cookies.map((value) => value.split(";")[0]).join("; "),
          origin: ORIGIN,
          "x-csrf-token": body.csrfToken,
          "content-type": "application/json",
        },
      };
    }

    const ali = await createUser("notify-ali@example.com", "notifyali");
    const veli = await createUser("notify-veli@example.com", "notifyveli");

    const thread = await app.inject({
      method: "POST",
      url: "/api/v1/forum/threads",
      headers: ali.headers,
      payload: {
        boardSlug: "yazilim",
        title: "Bildirim entegrasyon konusu",
        bodyMd: "Bildirimleri test ediyoruz.",
        tags: [],
      },
    });
    const threadId = (thread.json() as { publicId: string }).publicId;

    const reply = await app.inject({
      method: "POST",
      url: `/api/v1/forum/threads/${threadId}/posts`,
      headers: veli.headers,
      payload: { bodyMd: "Bu bir bildirim yanıtı." },
    });
    expect(reply.statusCode).toBe(200);

    const list = await app.inject({
      method: "GET",
      url: "/api/v1/notifications",
      headers: { cookie: ali.headers.cookie },
    });
    const listBody = list.json() as {
      items: Array<{ type: string; actor: { username: string } | null }>;
      unreadCount: number;
    };
    expect(
      listBody.items.some((item) => item.type === "reply" && item.actor?.username === "notifyveli"),
    ).toBe(true);
    expect(listBody.unreadCount).toBeGreaterThan(0);

    const threadDetail = await app.inject({
      method: "GET",
      url: `/api/v1/forum/threads/${threadId}`,
      headers: { cookie: ali.headers.cookie },
    });
    const firstPostId = (threadDetail.json() as { posts: Array<{ id: string }> }).posts[0]!.id;
    await app.inject({
      method: "POST",
      url: "/api/v1/reactions",
      headers: veli.headers,
      payload: { targetType: "post", targetId: firstPostId, kind: "like" },
    });
    const afterReaction = await app.inject({
      method: "GET",
      url: "/api/v1/notifications?filter=unread",
      headers: { cookie: ali.headers.cookie },
    });
    expect(
      (afterReaction.json() as { items: Array<{ type: string }> }).items.some(
        (item) => item.type === "reaction",
      ),
    ).toBe(true);

    await app.inject({
      method: "POST",
      url: `/api/v1/users/${veli.id}/block`,
      headers: ali.headers,
      payload: {},
    });
    await app.inject({
      method: "POST",
      url: `/api/v1/forum/threads/${threadId}/posts`,
      headers: veli.headers,
      payload: { bodyMd: "Engelden sonra @notifyali bahsetmesi." },
    });
    const afterBlockedMention = await app.inject({
      method: "GET",
      url: "/api/v1/notifications",
      headers: { cookie: ali.headers.cookie },
    });
    expect(
      (afterBlockedMention.json() as { items: Array<{ type: string }> }).items.some(
        (item) => item.type === "mention",
      ),
    ).toBe(false);

    await app.inject({
      method: "DELETE",
      url: `/api/v1/users/${veli.id}/block`,
      headers: ali.headers,
      payload: {},
    });
    const followAfterUnblock = await app.inject({
      method: "POST",
      url: `/api/v1/users/${ali.id}/follow`,
      headers: veli.headers,
      payload: {},
    });
    expect(followAfterUnblock.statusCode, String(followAfterUnblock.body)).toBe(200);
    const afterFollow = await app.inject({
      method: "GET",
      url: "/api/v1/notifications",
      headers: { cookie: ali.headers.cookie },
    });
    expect(
      (afterFollow.json() as { items: Array<{ type: string }> }).items.some(
        (item) => item.type === "follow",
      ),
    ).toBe(true);

    await app.inject({
      method: "PUT",
      url: "/api/v1/me/notification-preferences",
      headers: ali.headers,
      payload: { preferences: { reply: { inApp: false } } },
    });
    await app.inject({
      method: "POST",
      url: `/api/v1/forum/threads/${threadId}/posts`,
      headers: veli.headers,
      payload: { bodyMd: "Tercih kapatıldıktan sonra yanıt." },
    });
    const afterPreference = await app.inject({
      method: "GET",
      url: "/api/v1/notifications?filter=unread",
      headers: { cookie: ali.headers.cookie },
    });
    const unreadTypes = (afterPreference.json() as { items: Array<{ type: string }> }).items.map(
      (item) => item.type,
    );
    expect(unreadTypes.filter((type) => type === "reply").length).toBeLessThan(2);

    const markRead = await app.inject({
      method: "POST",
      url: "/api/v1/notifications/read",
      headers: ali.headers,
      payload: { all: true },
    });
    expect(markRead.statusCode).toBe(200);
    const count = await app.inject({
      method: "GET",
      url: "/api/v1/notifications/unread-count",
      headers: { cookie: ali.headers.cookie },
    });
    expect(count.json()).toMatchObject({ count: 0 });
  });

  it("enforces word filters, reports, sanctions and admin access", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "mod pass 12345",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "mod pass 12345", rememberMe: false },
      });
      const body = login.json() as { user: { id: string }; csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      return {
        id: body.user.id,
        headers: {
          cookie: cookies.map((value) => value.split(";")[0]).join("; "),
          origin: ORIGIN,
          "x-csrf-token": body.csrfToken,
          "content-type": "application/json",
        },
      };
    }

    const admin = await createUser("mod-admin@example.com", "modadmin");
    const member = await createUser("mod-member@example.com", "modmember");
    const prisma = app.get(PrismaService);
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { key: "admin" } });
    await prisma.user.update({ where: { id: admin.id }, data: { roleId: adminRole.id } });

    const forbidden = await app.inject({
      method: "GET",
      url: "/api/v1/admin/dashboard",
      headers: { cookie: member.headers.cookie },
    });
    expect(forbidden.statusCode).toBe(404);

    const filter = await app.inject({
      method: "POST",
      url: "/api/v1/moderation/filters",
      headers: admin.headers,
      payload: { pattern: "salak", action: "block", scope: "global" },
    });
    expect(filter.statusCode).toBe(200);

    const blocked = await app.inject({
      method: "POST",
      url: "/api/v1/forum/threads",
      headers: member.headers,
      payload: {
        boardSlug: "yazilim",
        title: "Kelime filtresi testi",
        bodyMd: "Bu s.a.l.a.k bir metin.",
        tags: [],
      },
    });
    expect(blocked.statusCode).toBe(400);
    expect(blocked.json()).toMatchObject({ code: "moderation.blocked_word" });

    const thread = await app.inject({
      method: "POST",
      url: "/api/v1/forum/threads",
      headers: member.headers,
      payload: {
        boardSlug: "yazilim",
        title: "Rapor edilecek konu",
        bodyMd: "Temiz bir metin.",
        tags: [],
      },
    });
    const threadId = (thread.json() as { publicId: string }).publicId;
    const detail = await app.inject({ method: "GET", url: `/api/v1/forum/threads/${threadId}` });
    const postId = (detail.json() as { posts: Array<{ id: string }> }).posts[0]!.id;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const report = await app.inject({
        method: "POST",
        url: "/api/v1/reports",
        headers: member.headers,
        payload: { targetType: "post", targetId: postId, reason: "spam" },
      });
      expect(report.statusCode).toBe(200);
    }

    const queue = await app.inject({
      method: "GET",
      url: "/api/v1/moderation/reports?status=open",
      headers: { cookie: admin.headers.cookie },
    });
    expect(queue.statusCode).toBe(200);
    const reports = (queue.json() as { items: Array<{ id: string }> }).items;
    expect(reports).toHaveLength(1);
    const resolve = await app.inject({
      method: "POST",
      url: `/api/v1/moderation/reports/${reports[0]!.id}`,
      headers: admin.headers,
      payload: { action: "resolve", resolution: "test" },
    });
    expect(resolve.statusCode).toBe(200);

    const mute = await app.inject({
      method: "POST",
      url: "/api/v1/moderation/sanctions",
      headers: admin.headers,
      payload: { userId: member.id, type: "mute", reason: "test mute" },
    });
    expect(mute.statusCode).toBe(200);
    const mutedPost = await app.inject({
      method: "POST",
      url: `/api/v1/forum/threads/${threadId}/posts`,
      headers: member.headers,
      payload: { bodyMd: "Susturulmuşken yanıt." },
    });
    expect(mutedPost.statusCode).toBe(403);

    const suspend = await app.inject({
      method: "POST",
      url: "/api/v1/moderation/sanctions",
      headers: admin.headers,
      payload: { userId: member.id, type: "suspension", reason: "test suspension" },
    });
    expect(suspend.statusCode).toBe(200);
    const rejectedSession = await app.inject({
      method: "GET",
      url: "/api/v1/auth/session",
      headers: { cookie: member.headers.cookie },
    });
    expect(rejectedSession.json()).toMatchObject({ user: null });

    const flags = await app.inject({
      method: "GET",
      url: "/api/v1/admin/flags",
      headers: { cookie: admin.headers.cookie },
    });
    expect(flags.statusCode).toBe(200);
    expect((flags.json() as { flags: unknown[] }).flags.length).toBeGreaterThan(0);
  });

  it("creates DMs, enforces blocks and shows unread messages", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "chat pass 12345",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "chat pass 12345", rememberMe: false },
      });
      const body = login.json() as { user: { id: string }; csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      return {
        id: body.user.id,
        headers: {
          cookie: cookies.map((value) => value.split(";")[0]).join("; "),
          origin: ORIGIN,
          "x-csrf-token": body.csrfToken,
          "content-type": "application/json",
        },
      };
    }

    const ali = await createUser("chat-ali@example.com", "chatali");
    const veli = await createUser("chat-veli@example.com", "chatveli");

    const dm = await app.inject({
      method: "POST",
      url: "/api/v1/chat/dm",
      headers: ali.headers,
      payload: { userId: veli.id },
    });
    expect(dm.statusCode).toBe(200);
    const conversationId = (dm.json() as { id: string }).id;

    const message = await app.inject({
      method: "POST",
      url: `/api/v1/chat/conversations/${conversationId}/messages`,
      headers: ali.headers,
      payload: { bodyMd: "Merhaba **veli**", clientMsgId: "client-chat-1" },
    });
    expect(message.statusCode).toBe(200);
    expect((message.json() as { bodyHtml: string }).bodyHtml).toContain("<strong>veli</strong>");

    const list = await app.inject({
      method: "GET",
      url: "/api/v1/chat/conversations",
      headers: { cookie: veli.headers.cookie },
    });
    expect(list.json()).toMatchObject({
      items: [{ id: conversationId, unreadCount: 1, lastMessage: "Merhaba veli" }],
    });

    await app.inject({
      method: "POST",
      url: `/api/v1/users/${ali.id}/block`,
      headers: veli.headers,
      payload: {},
    });
    const blocked = await app.inject({
      method: "POST",
      url: "/api/v1/chat/dm",
      headers: ali.headers,
      payload: { userId: veli.id },
    });
    expect(blocked.statusCode).toBe(403);
  });

  it("creates sözlük topics with Turkish-aware titles, writes and favourites entries", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "sozluk pass 12345",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "sozluk pass 12345", rememberMe: false },
      });
      const body = login.json() as { user: { id: string }; csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      return {
        id: body.user.id,
        headers: {
          cookie: cookies.map((value) => value.split(";")[0]).join("; "),
          origin: ORIGIN,
          "x-csrf-token": body.csrfToken,
          "content-type": "application/json",
        },
      };
    }

    const yazar = await createUser("sozluk-yazar@example.com", "sozlukyazar");
    const okur = await createUser("sozluk-okur@example.com", "sozlukokur");
    await app.get(PrismaService).user.update({ where: { id: yazar.id }, data: { trustLevel: 1 } });

    const create = await app.inject({
      method: "POST",
      url: "/api/v1/sozluk/topics",
      headers: yazar.headers,
      payload: {
        title: "İstanbul",
        firstEntry: "Boğaz’ın iki yakasında kurulmuş şehir. (bkz: Türkiye)",
      },
    });
    expect(create.statusCode).toBe(200);
    const created = create.json() as {
      topic: { id: string; slug: string };
      entries: Array<{ id: string; bodyHtml: string }>;
    };
    expect(created.topic.slug).toBe("istanbul");
    expect(created.entries[0]?.bodyHtml).toContain('href="/sozluk/b/t%C3%BCrkiye"');

    const duplicate = await app.inject({
      method: "POST",
      url: "/api/v1/sozluk/topics",
      headers: yazar.headers,
      payload: { title: "ISTANBUL", firstEntry: "aynı başlık tekrar açılamaz" },
    });
    expect(duplicate.statusCode).toBe(409);

    const other = await app.inject({
      method: "POST",
      url: `/api/v1/sozluk/topics/${created.topic.slug}/entries`,
      headers: okur.headers,
      payload: { bodyMd: "Ikinci entry buraya geliyor." },
    });
    expect(other.statusCode).toBe(200);

    const favorite = await app.inject({
      method: "POST",
      url: `/api/v1/sozluk/entries/${created.entries[0]?.id}/favorite`,
      headers: okur.headers,
      payload: {},
    });
    expect(favorite.statusCode).toBe(200);
    expect(favorite.json()).toMatchObject({ favorited: true, count: 1 });

    const detail = await app.inject({
      method: "GET",
      url: `/api/v1/sozluk/topics/${created.topic.slug}`,
    });
    const body = detail.json() as {
      entries: Array<{ entryNumber: number; bodyHtml: string }>;
    };
    // The second author is TL0: their first entry waits in the çaylak queue.
    expect(body.entries).toHaveLength(1);
    expect(body.entries[0]?.bodyHtml).toContain("Boğaz");

    const ownView = await app.inject({
      method: "GET",
      url: `/api/v1/sozluk/topics/${created.topic.slug}`,
      headers: { cookie: okur.headers.cookie },
    });
    expect((ownView.json() as { entries: unknown[] }).entries).toHaveLength(2);

    const autocomplete = await app.inject({
      method: "GET",
      url: "/api/v1/sozluk/autocomplete?q=ISTANBUL",
    });
    expect(autocomplete.json()).toMatchObject({
      items: [{ slug: "istanbul", title: "istanbul" }],
    });
  });

  it("runs ranked polls with instant runoff and enforces ballot rules", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "poll pass 12345",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "poll pass 12345", rememberMe: false },
      });
      const body = login.json() as { user: { id: string }; csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      return {
        id: body.user.id,
        headers: {
          cookie: cookies.map((value) => value.split(";")[0]).join("; "),
          origin: ORIGIN,
          "x-csrf-token": body.csrfToken,
          "content-type": "application/json",
        },
      };
    }

    const author = await createUser("poll-author@example.com", "pollauthor");
    const one = await createUser("poll-one@example.com", "pollone");
    const two = await createUser("poll-two@example.com", "polltwo");
    const three = await createUser("poll-three@example.com", "pollthree");

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/polls",
      headers: author.headers,
      payload: {
        question: "Hangi seçenek en iyi?",
        kind: "ranked",
        options: ["a", "b", "c"],
        maxChoices: 1,
        resultsVisibility: "after_vote",
        allowChange: false,
        minTrustLevel: 0,
      },
    });
    expect(created.statusCode).toBe(200);
    const poll = created.json() as {
      publicId: string;
      options: Array<{ id: string; label: string }>;
    };
    const [a, b, c] = poll.options.map((option) => option.id) as [string, string, string];

    async function vote(user: { headers: Record<string, string> }, order: string[]) {
      return app.inject({
        method: "POST",
        url: `/api/v1/polls/${poll.publicId}/votes`,
        headers: user.headers,
        payload: { optionIds: order },
      });
    }

    expect((await vote(one, [b!, a!, c!])).statusCode).toBe(200);
    expect((await vote(two, [c!, b!, a!])).statusCode).toBe(200);
    const third = await vote(three, [b!, c!, a!]);
    expect(third.statusCode).toBe(200);
    const thirdBody = third.json() as { irv: { winner: string }; totalVotes: number };
    expect(thirdBody.totalVotes).toBe(3);
    expect(thirdBody.irv.winner).toBe(b);

    const duplicate = await vote(one, [a!, b!, c!]);
    expect(duplicate.statusCode).toBe(409);

    const anonymous = await app.inject({
      method: "GET",
      url: `/api/v1/polls/${poll.publicId}`,
    });
    expect(anonymous.json()).toMatchObject({ resultsVisible: false, totalVotes: 0 });

    const rankedWithoutAll = await vote(author, [a!]);
    expect(rankedWithoutAll.statusCode).toBe(400);
  });

  it("enforces debate deadlines, registration cutoff and vote-shift winner", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "debate pass 12345",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "debate pass 12345", rememberMe: false },
      });
      const body = login.json() as { user: { id: string }; csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      return {
        id: body.user.id,
        username,
        headers: {
          cookie: cookies.map((value) => value.split(";")[0]).join("; "),
          origin: ORIGIN,
          "x-csrf-token": body.csrfToken,
          "content-type": "application/json",
        },
      };
    }

    const moderator = await createUser("debate-mod@example.com", "debatemod");
    const pro = await createUser("debate-pro@example.com", "debatepro");
    const con = await createUser("debate-con@example.com", "debatecon");
    const voter = await createUser("debate-voter@example.com", "debatevoter");

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/debates",
      headers: moderator.headers,
      payload: {
        motion: "Bu meclis açık kaynak yazılımın her zaman daha güvenli olduğuna inanır",
        proUsername: pro.username,
        conUsername: con.username,
        startsAt: new Date(Date.now() + 5 * 60_000).toISOString(),
        format: "oxford",
        roundSeconds: 300,
      },
    });
    expect(created.statusCode).toBe(200);
    const debate = created.json() as { publicId: string };

    const started = await app.inject({
      method: "POST",
      url: `/api/v1/debates/${debate.publicId}/start`,
      headers: moderator.headers,
      payload: {},
    });
    expect(started.statusCode).toBe(200);

    const round = await app.inject({
      method: "POST",
      url: `/api/v1/debates/${debate.publicId}/rounds`,
      headers: pro.headers,
      payload: {
        bodyMd:
          "Açık kaynak kodun görünür olması, hataların daha hızlı bulunmasını sağlar ve kapalı kaynak kutulara göre denetlenebilirlik sunar.",
      },
    });
    expect(round.statusCode).toBe(200);

    // Server clock wins: a past deadline rejects even a well-formed submission.
    await app.get(PrismaService).debate.update({
      where: { publicId: debate.publicId },
      data: { roundDeadline: new Date(Date.now() - 1_000) },
    });
    const late = await app.inject({
      method: "POST",
      url: `/api/v1/debates/${debate.publicId}/rounds`,
      headers: con.headers,
      payload: {
        bodyMd:
          "Görünürlük güvenlik değildir; bakımsız açık kaynak projeler uzun süre yamalanmadan kalabilir ve bu daha büyük bir risk üretir.",
      },
    });
    expect(late.statusCode).toBe(400);

    await app.get(PrismaService).debate.update({
      where: { publicId: debate.publicId },
      data: { roundDeadline: new Date(Date.now() + 300_000) },
    });
    const onTime = await app.inject({
      method: "POST",
      url: `/api/v1/debates/${debate.publicId}/rounds`,
      headers: con.headers,
      payload: {
        bodyMd:
          "Görünürlük güvenlik değildir; bakımsız açık kaynak projeler uzun süre yamalanmadan kalabilir ve bu daha büyük bir risk üretir.",
      },
    });
    expect(onTime.statusCode).toBe(200);

    const lateUser = await createUser("debate-late@example.com", "debatelate");
    await app.get(PrismaService).debate.update({
      where: { publicId: debate.publicId },
      data: { startsAt: new Date(Date.now() - 60_000), status: "voting" },
    });
    const lateVote = await app.inject({
      method: "POST",
      url: `/api/v1/debates/${debate.publicId}/votes`,
      headers: lateUser.headers,
      payload: { phase: "post", choice: "pro" },
    });
    expect(lateVote.statusCode).toBe(403);

    // Pre: 2 pro, 1 con. Post: 1 pro, 3 con → con wins the persuasion shift.
    const record = await app.get(PrismaService).debate.findUniqueOrThrow({
      where: { publicId: debate.publicId },
    });
    await app.get(PrismaService).debate.update({
      where: { id: record.id },
      data: { startsAt: new Date(Date.now() + 60_000) },
    });
    for (const [user, choice] of [
      [moderator, "pro"],
      [voter, "pro"],
      [pro, "con"],
    ] as const) {
      await app.get(PrismaService).debateVote.create({
        data: { debateId: record.id, userId: user.id, phase: "pre", choice },
      });
    }
    for (const [user, choice] of [
      [moderator, "con"],
      [voter, "con"],
      [pro, "pro"],
      [con, "con"],
    ] as const) {
      await app.get(PrismaService).debateVote.create({
        data: { debateId: record.id, userId: user.id, phase: "post", choice },
      });
    }
    const closed = await app.inject({
      method: "POST",
      url: `/api/v1/debates/${debate.publicId}/close`,
      headers: moderator.headers,
      payload: {},
    });
    expect(closed.statusCode).toBe(200);
    expect((closed.json() as { debate: { winnerSide: string | null } }).debate.winnerSide).toBe(
      "con",
    );
  });

  it("verifies game replays, rejects tampered scores and writes a double-entry ledger", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "game-player@example.com",
        username: "gameplayer",
        password: "game pass 12345",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);
    const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token },
    });
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "gameplayer", password: "game pass 12345", rememberMe: false },
    });
    const body = login.json() as { user: { id: string }; csrfToken: string };
    const cookies = (
      Array.isArray(login.headers["set-cookie"])
        ? login.headers["set-cookie"]
        : [login.headers["set-cookie"] ?? ""]
    ) as string[];
    const headers = {
      cookie: cookies.map((value) => value.split(";")[0]).join("; "),
      origin: ORIGIN,
      "x-csrf-token": body.csrfToken,
      "content-type": "application/json",
    };

    const started = await app.inject({
      method: "POST",
      url: "/api/v1/games/merge/sessions",
      headers,
      payload: { mode: "solo" },
    });
    expect(started.statusCode).toBe(200);
    const session = started.json() as { id: string; seed: string };
    const game = new MergeGame(session.seed);
    const moves: string[] = [];
    const directions = ["left", "up", "right", "down"] as const;
    for (let index = 0; index < 80 && !game.over; index += 1) {
      const direction = directions[index % 4]!;
      if (game.move(direction).moved) moves.push(direction);
    }
    await app.get(PrismaService).gameSession.update({
      where: { id: session.id },
      data: { startedAt: new Date(Date.now() - 5_000) },
    });

    const tampered = await app.inject({
      method: "POST",
      url: `/api/v1/games/merge/sessions/${session.id}/score`,
      headers,
      payload: { score: game.score + 1, moves, durationMs: 5_000 },
    });
    expect(tampered.statusCode).toBe(400);
    expect((tampered.json() as { code: string }).code).toBe("game.score_mismatch");

    const valid = await app.inject({
      method: "POST",
      url: `/api/v1/games/merge/sessions/${session.id}/score`,
      headers,
      payload: { score: game.score, moves, durationMs: 5_000 },
    });
    expect(valid.statusCode).toBe(200);
    const result = valid.json() as { verified: boolean; pointsAwarded: number; best: number };
    expect(result.verified).toBe(true);
    expect(result.best).toBe(game.score);

    const ledger = await app.get(PrismaService).pointsLedgerEntry.findMany({
      where: { sourceType: "game_session", sourceId: session.id },
    });
    expect(ledger).toHaveLength(2);
    expect(ledger.reduce((sum, entry) => sum + entry.delta, 0)).toBe(0);
    expect(ledger.find((entry) => entry.accountType === "user")?.delta).toBe(result.pointsAwarded);

    const leaderboard = await app.inject({
      method: "GET",
      url: "/api/v1/games/merge/leaderboard?period=all",
    });
    expect(leaderboard.json()).toMatchObject({
      items: [{ username: "gameplayer", score: game.score, verified: true }],
    });
  });

  it("runs a server-authoritative xox match and rejects illegal moves", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "match pass 12345",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "match pass 12345", rememberMe: false },
      });
      const body = login.json() as { user: { id: string }; csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      return {
        id: body.user.id,
        headers: {
          cookie: cookies.map((value) => value.split(";")[0]).join("; "),
          origin: ORIGIN,
          "x-csrf-token": body.csrfToken,
          "content-type": "application/json",
        },
      };
    }

    const one = await createUser("match-one@example.com", "matchone");
    const two = await createUser("match-two@example.com", "matchtwo");
    const created = await app.inject({
      method: "POST",
      url: "/api/v1/matches",
      headers: one.headers,
      payload: { gameKey: "xox" },
    });
    expect(created.statusCode).toBe(200);
    const match = created.json() as { publicId: string };

    const joined = await app.inject({
      method: "POST",
      url: `/api/v1/matches/${match.publicId}/join`,
      headers: two.headers,
      payload: {},
    });
    expect(joined.statusCode).toBe(200);
    expect(joined.json()).toMatchObject({ status: "live", mySide: 2 });

    async function move(user: { headers: Record<string, string> }, cell: number) {
      return app.inject({
        method: "POST",
        url: `/api/v1/matches/${match.publicId}/moves`,
        headers: user.headers,
        payload: { cell },
      });
    }

    expect((await move(one, 0)).statusCode).toBe(200);
    const outOfTurn = await move(one, 1);
    expect(outOfTurn.statusCode).toBe(400);
    expect((outOfTurn.json() as { code: string }).code).toBe("match.not_your_turn");
    const taken = await move(two, 0);
    expect(taken.statusCode).toBe(400);
    expect((taken.json() as { code: string }).code).toBe("match.cell_taken");

    expect((await move(two, 3)).statusCode).toBe(200);
    expect((await move(one, 1)).statusCode).toBe(200);
    expect((await move(two, 4)).statusCode).toBe(200);
    const winning = await move(one, 2);
    expect(winning.statusCode).toBe(200);
    expect(winning.json()).toMatchObject({
      status: "finished",
      winnerId: one.id,
      isDraw: false,
    });
  });

  it("serves lessons without leaking quiz answers and validates attempts server-side", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "learn-user@example.com",
        username: "learnuser",
        password: "learn pass 12345",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);
    const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token },
    });
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "learnuser", password: "learn pass 12345", rememberMe: false },
    });
    const body = login.json() as { csrfToken: string };
    const cookies = (
      Array.isArray(login.headers["set-cookie"])
        ? login.headers["set-cookie"]
        : [login.headers["set-cookie"] ?? ""]
    ) as string[];
    const headers = {
      cookie: cookies.map((value) => value.split(";")[0]).join("; "),
      origin: ORIGIN,
      "x-csrf-token": body.csrfToken,
      "content-type": "application/json",
    };

    const course = await app.inject({
      method: "GET",
      url: "/api/v1/learn/courses/netmekan-nasil-yapildi",
    });
    expect(course.statusCode).toBe(200);
    const detail = course.json() as { lessons: Array<{ id: string }> };
    const lessonId = detail.lessons[0]?.id;
    const lesson = await app.inject({ method: "GET", url: `/api/v1/learn/lessons/${lessonId}` });
    expect(lesson.statusCode).toBe(200);
    const lessonJson = lesson.json() as { quiz: Array<{ id: string; options: string[] }> };
    expect(lessonJson.quiz.length).toBeGreaterThan(0);
    expect(JSON.stringify(lessonJson)).not.toContain("correctIndex");

    const questionId = lessonJson.quiz[0]?.id;
    const wrong = await app.inject({
      method: "POST",
      url: `/api/v1/learn/quizzes/${questionId}/attempts`,
      headers,
      payload: { choice: 1 },
    });
    expect(wrong.statusCode).toBe(200);
    expect(wrong.json()).toMatchObject({ correct: false, correctIndex: 0 });

    const universities = await app.inject({
      method: "GET",
      url: "/api/v1/student/universities?q=Boğaziçi",
    });
    const university = (
      universities.json() as { items: Array<{ id: string; boardVisible: boolean }> }
    ).items[0]!;
    expect(university.boardVisible).toBe(false);
    await app.inject({
      method: "PUT",
      url: "/api/v1/me/education",
      headers,
      payload: { universityId: university.id, isPublic: true },
    });
    const after = await app.inject({
      method: "GET",
      url: "/api/v1/student/universities?q=Boğaziçi",
    });
    expect((after.json() as { items: Array<{ memberCount: number }> }).items[0]?.memberCount).toBe(
      1,
    );

    const deck = await app.inject({
      method: "POST",
      url: "/api/v1/learn/decks",
      headers,
      payload: { title: "HTTP kodları", isPublic: false },
    });
    expect(deck.statusCode).toBe(200);
    const deckId = (deck.json() as { id: string }).id;
    const card = await app.inject({
      method: "POST",
      url: "/api/v1/learn/cards",
      headers,
      payload: { deckId, front: "404", back: "Not Found" },
    });
    expect(card.statusCode).toBe(204);
    const due = await app.inject({
      method: "GET",
      url: "/api/v1/learn/reviews/due",
      headers: { cookie: headers.cookie },
    });
    const dueCard = (due.json() as Array<{ id: string }>)[0]!;
    const review = await app.inject({
      method: "POST",
      url: `/api/v1/learn/cards/${dueCard.id}/review`,
      headers,
      payload: { grade: 5 },
    });
    expect(review.statusCode).toBe(200);
    const reviewed = review.json() as { dueAt: string };
    expect(new Date(reviewed.dueAt).getTime()).toBeGreaterThan(Date.now());
  });

  it("gates event links, writes valid ICS and hides secret groups", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string, trustLevel = 0) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "event pass 12345",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      if (trustLevel > 0) {
        const created = await app
          .get(PrismaService)
          .user.findUniqueOrThrow({ where: { username } });
        await app.get(PrismaService).user.update({
          where: { id: created.id },
          data: { trustLevel },
        });
      }
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "event pass 12345", rememberMe: false },
      });
      const body = login.json() as { user: { id: string }; csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      return {
        id: body.user.id,
        headers: {
          cookie: cookies.map((value) => value.split(";")[0]).join("; "),
          origin: ORIGIN,
          "x-csrf-token": body.csrfToken,
          "content-type": "application/json",
        },
      };
    }

    const organizer = await createUser("event-org@example.com", "eventorg", 1);

    const group = await app.inject({
      method: "POST",
      url: "/api/v1/groups",
      headers: organizer.headers,
      payload: {
        name: "Test Kulübü",
        slug: "test-kulubu",
        description: "Test amaçlı bir topluluk.",
        visibility: "public",
        joinPolicy: "open",
      },
    });
    expect(group.statusCode).toBe(200);
    const secret = await app.inject({
      method: "POST",
      url: "/api/v1/groups",
      headers: organizer.headers,
      payload: {
        name: "Gizli Kulüp",
        slug: "gizli-kulup",
        description: "Listelenmemesi gereken kulüp.",
        visibility: "secret",
        joinPolicy: "invite",
      },
    });
    expect(secret.statusCode).toBe(200);
    const hidden = await app.inject({ method: "GET", url: "/api/v1/groups/gizli-kulup" });
    expect(hidden.statusCode).toBe(404);

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/events",
      headers: organizer.headers,
      payload: {
        title: "Test buluşması",
        description: "Etkinlik açıklaması yeterince uzun.",
        kind: "online",
        startsAt: "2027-01-15T17:00:00.000Z",
        timezone: "Europe/Istanbul",
        onlineUrl: "https://example.com/live",
      },
    });
    expect(created.statusCode).toBe(200);
    const event = created.json() as { publicId: string };

    const before = await app.inject({ method: "GET", url: `/api/v1/events/${event.publicId}` });
    expect((before.json() as { event: { onlineUrl: string | null } }).event.onlineUrl).toBeNull();

    await app.inject({
      method: "POST",
      url: `/api/v1/events/${event.publicId}/rsvp`,
      headers: organizer.headers,
      payload: { status: "going" },
    });
    const stillHidden = await app.inject({
      method: "GET",
      url: `/api/v1/events/${event.publicId}`,
    });
    expect(
      (stillHidden.json() as { event: { onlineUrl: string | null } }).event.onlineUrl,
    ).toBeNull();

    await app.get(PrismaService).event.update({
      where: { publicId: event.publicId },
      data: { startsAt: new Date(Date.now() + 5 * 60_000) },
    });
    const visible = await app.inject({
      method: "GET",
      url: `/api/v1/events/${event.publicId}`,
      headers: { cookie: organizer.headers.cookie },
    });
    expect(visible.json()).toMatchObject({
      onlineUrlVisible: true,
      event: { onlineUrl: "https://example.com/live" },
    });

    const ics = await app.inject({
      method: "GET",
      url: `/api/v1/events/${event.publicId}/ics`,
    });
    expect(ics.statusCode).toBe(200);
    expect(ics.body).toContain("BEGIN:VCALENDAR");
    // 20:00 Europe/Istanbul is 17:00 UTC; ICS uses UTC instants.
    expect(ics.body).toContain("DTSTART");
  });

  it("dedupes payment webhooks, charges idempotent shop buys and reconciles the wallet", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "market-user@example.com",
        username: "marketuser",
        password: "market pass 12345",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);
    const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token },
    });
    await app.get(PrismaService).user.update({
      where: { username: "marketuser" },
      data: { trustLevel: 2 },
    });
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "marketuser", password: "market pass 12345", rememberMe: false },
    });
    const body = login.json() as { user: { id: string }; csrfToken: string };
    const cookies = (
      Array.isArray(login.headers["set-cookie"])
        ? login.headers["set-cookie"]
        : [login.headers["set-cookie"] ?? ""]
    ) as string[];
    const headers = {
      cookie: cookies.map((value) => value.split(";")[0]).join("; "),
      origin: ORIGIN,
      "x-csrf-token": body.csrfToken,
      "content-type": "application/json",
    };

    const restricted = await app.inject({
      method: "POST",
      url: "/api/v1/market/listings",
      headers,
      payload: {
        title: "Özel ders ilanı",
        description: "Matematik için özel ders veriyorum, ayrıntı için yazın.",
        categorySlug: "hizmetler",
        kind: "service",
        condition: "good",
      },
    });
    expect(restricted.statusCode).toBe(200);
    expect((restricted.json() as { status: string }).status).toBe("pending");
    const publicList = await app.inject({ method: "GET", url: "/api/v1/market/listings" });
    expect(publicList.body).not.toContain("Özel ders ilanı");

    const checkout = await app.inject({
      method: "POST",
      url: "/api/v1/payments/checkout",
      headers,
      payload: { productKey: "np_100", idempotencyKey: "order-test-1" },
    });
    expect(checkout.statusCode).toBe(200);
    const order = checkout.json() as { publicId: string };
    const payload = { eventId: "evt-test-1", orderPublicId: order.publicId, status: "paid" };
    const signature = createHmac("sha256", "dev-fakepay-webhook-secret")
      .update(JSON.stringify(payload))
      .digest("hex");
    for (let index = 0; index < 5; index += 1) {
      const hook = await app.inject({
        method: "POST",
        url: "/api/v1/payments/webhooks/fakepay",
        headers: { "content-type": "application/json", "x-fakepay-signature": signature },
        payload,
      });
      expect(hook.statusCode).toBe(200);
    }
    const paid = await app
      .get(PrismaService)
      .order.findUniqueOrThrow({ where: { publicId: order.publicId } });
    expect(paid.status).toBe("paid");
    const grants = await app.get(PrismaService).pointsLedgerEntry.findMany({
      where: { sourceType: "order", sourceId: paid.id, accountType: "user" },
    });
    expect(grants).toHaveLength(1);
    expect(grants[0]?.delta).toBe(100);

    const buy = () =>
      app.inject({
        method: "POST",
        url: "/api/v1/shop/items/frame-gold/buy",
        headers,
        payload: { idempotencyKey: "buy-frame-1" },
      });
    expect((await buy()).statusCode).toBe(200);
    expect((await buy()).statusCode).toBe(200);
    const wallet = await app.get(WalletService).balance(body.user.id);
    expect(wallet).toBe(50);
    const inventory = await app
      .get(PrismaService)
      .inventoryItem.count({ where: { userId: body.user.id, itemKey: "frame-gold" } });
    expect(inventory).toBe(1);

    await app.get(PrismaService).walletBalance.update({
      where: { userId: body.user.id },
      data: { balance: 999 },
    });
    const mismatches = await app.get(WalletService).reconcile();
    expect(mismatches).toEqual([{ userId: body.user.id, cached: 999, actual: 50 }]);
  });

  it("restricts watch-party controls to the host", async () => {
    const startedAt = Date.now() - 5_000;
    async function createUser(email: string, username: string) {
      const register = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: {
          email,
          username,
          password: "cinema pass 12345",
          birthDate: "1990-01-01",
          acceptTerms: true,
          acknowledgePrivacy: true,
          newsletter: false,
          locale: "tr",
          turnstileToken: "dev-bypass",
          startedAt,
        },
      });
      expect(register.statusCode).toBe(200);
      const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
      await app.inject({
        method: "POST",
        url: "/api/v1/auth/email/verify",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { token },
      });
      const login = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        payload: { identifier: username, password: "cinema pass 12345", rememberMe: false },
      });
      const body = login.json() as { csrfToken: string };
      const cookies = (
        Array.isArray(login.headers["set-cookie"])
          ? login.headers["set-cookie"]
          : [login.headers["set-cookie"] ?? ""]
      ) as string[];
      return {
        headers: {
          cookie: cookies.map((value) => value.split(";")[0]).join("; "),
          origin: ORIGIN,
          "x-csrf-token": body.csrfToken,
          "content-type": "application/json",
        },
      };
    }

    const host = await createUser("cinema-host@example.com", "cinemahost");
    const guest = await createUser("cinema-guest@example.com", "cinemaguest");
    const title = await app.inject({ method: "GET", url: "/api/v1/cinema/titles/nosferatu-1922" });
    expect(title.statusCode).toBe(200);
    const detail = title.json() as {
      title: { id: string };
      sources: Array<{ id: string; provider: string }>;
    };
    expect(detail.sources[0]?.provider).toBe("archive_org");

    const created = await app.inject({
      method: "POST",
      url: "/api/v1/cinema/parties",
      headers: host.headers,
      payload: { titleId: detail.title.id, sourceId: detail.sources[0]?.id, isPublic: true },
    });
    expect(created.statusCode).toBe(200);
    const party = created.json() as { publicId: string; isHost: boolean };
    expect(party.isHost).toBe(true);

    const join = await app.inject({
      method: "POST",
      url: `/api/v1/cinema/parties/${party.publicId}/join`,
      headers: guest.headers,
      payload: {},
    });
    expect(join.statusCode).toBe(200);

    const denied = await app.inject({
      method: "POST",
      url: `/api/v1/cinema/parties/${party.publicId}/control`,
      headers: guest.headers,
      payload: { action: "play" },
    });
    expect(denied.statusCode).toBe(403);

    const played = await app.inject({
      method: "POST",
      url: `/api/v1/cinema/parties/${party.publicId}/control`,
      headers: host.headers,
      payload: { action: "play" },
    });
    expect(played.statusCode).toBe(200);
    expect((played.json() as { state: { playing: boolean } }).state.playing).toBe(true);
  });

  it("encrypts AI keys, creates bot accounts and enforces the token budget", async () => {
    const startedAt = Date.now() - 5_000;
    const register = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "ai-owner@example.com",
        username: "aiowner",
        password: "ai pass 12345",
        birthDate: "1990-01-01",
        acceptTerms: true,
        acknowledgePrivacy: true,
        newsletter: false,
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt,
      },
    });
    expect(register.statusCode).toBe(200);
    const token = mail.sendVerification.mock.calls.at(-1)?.[3] as string;
    await app.inject({
      method: "POST",
      url: "/api/v1/auth/email/verify",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token },
    });
    await app.get(PrismaService).user.update({
      where: { username: "aiowner" },
      data: { trustLevel: 2 },
    });
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { identifier: "aiowner", password: "ai pass 12345", rememberMe: false },
    });
    const body = login.json() as { user: { id: string }; csrfToken: string };
    const cookies = (
      Array.isArray(login.headers["set-cookie"])
        ? login.headers["set-cookie"]
        : [login.headers["set-cookie"] ?? ""]
    ) as string[];
    const headers = {
      cookie: cookies.map((value) => value.split(";")[0]).join("; "),
      origin: ORIGIN,
      "x-csrf-token": body.csrfToken,
      "content-type": "application/json",
    };
    const rawKey = "sk-ant-test-secret-key-123456";
    const credential = await app.inject({
      method: "POST",
      url: "/api/v1/me/ai/credentials",
      headers,
      payload: {
        provider: "anthropic",
        label: "Test",
        key: rawKey,
        modelName: "claude-sonnet-4-5",
        monthlyTokenBudget: 1000,
      },
    });
    expect(credential.statusCode).toBe(200);
    const credentialId = (credential.json() as { id: string }).id;
    const stored = await app
      .get(PrismaService)
      .aiCredential.findUniqueOrThrow({ where: { id: credentialId } });
    expect(stored.keyEncrypted).not.toContain(rawKey);

    const bot = await app.inject({
      method: "POST",
      url: "/api/v1/me/bots",
      headers,
      payload: {
        handle: "test_bot",
        displayName: "Test Bot",
        persona: "Test amaçlı sabırlı bir bot.",
        credentialId,
      },
    });
    expect(bot.statusCode).toBe(200);
    const botId = (bot.json() as { id: string }).id;
    const botUser = await app
      .get(PrismaService)
      .user.findUniqueOrThrow({ where: { username: "test_bot" } });
    expect(botUser.isBot).toBe(true);
    expect(botUser.botOwnerId).toBe(body.user.id);

    await app.get(PrismaService).aiCredential.update({
      where: { id: credentialId },
      data: { tokensUsed: 1000 },
    });
    const exhausted = await app.inject({
      method: "POST",
      url: `/api/v1/me/bots/${botId}/ask`,
      headers,
      payload: { prompt: "Merhaba" },
    });
    expect(exhausted.statusCode).toBe(403);
    expect((exhausted.json() as { code: string }).code).toBe("ai.budget_exhausted");
  });

  it("runs a double opt-in newsletter subscription and unsubscribe", async () => {
    const subscribe = await app.inject({
      method: "POST",
      url: "/api/v1/newsletter/subscribe",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: {
        email: "Bulten@Example.com",
        locale: "tr",
        turnstileToken: "dev-bypass",
        startedAt: Date.now() - 5_000,
      },
    });
    expect(subscribe.statusCode).toBe(200);
    const confirmToken = mail.sendNewsletterConfirmation.mock.calls.at(-1)?.[2] as string;
    expect(confirmToken).toBeTruthy();

    const confirm = await app.inject({
      method: "POST",
      url: "/api/v1/newsletter/confirm",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      payload: { token: confirmToken },
    });
    expect(confirm.statusCode).toBe(200);
    const subscriber = await app
      .get(PrismaService)
      .newsletterSubscriber.findUnique({ where: { email: "bulten@example.com" } });
    expect(subscriber?.confirmedAt).toBeInstanceOf(Date);

    const unsubscribeToken = mail.sendNewsletterWelcome.mock.calls.at(-1)?.[2] as string;
    const unsubscribe = await app.inject({
      method: "GET",
      url: `/api/v1/newsletter/unsubscribe?token=${encodeURIComponent(unsubscribeToken)}`,
    });
    expect(unsubscribe.statusCode).toBe(200);
    const after = await app
      .get(PrismaService)
      .newsletterSubscriber.findUnique({ where: { email: "bulten@example.com" } });
    expect(after?.unsubscribedAt).toBeInstanceOf(Date);
  });
});
