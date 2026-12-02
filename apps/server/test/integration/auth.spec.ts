import { execFileSync } from "node:child_process";
import path from "node:path";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { ValkeyContainer, type StartedValkeyContainer } from "@testcontainers/valkey";
import { Test } from "@nestjs/testing";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import fastifyCookie from "@fastify/cookie";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppModule } from "../../src/app.module.js";
import { MailService } from "../../src/core/mail/mail.service.js";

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
});
