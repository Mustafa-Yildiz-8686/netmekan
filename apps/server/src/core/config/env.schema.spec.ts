import { describe, expect, it } from "vitest";
import { ConfigValidationError, parseEnv } from "./env.schema.js";

const validEnv = {
  DATABASE_URL: "postgresql://netmekan:netmekan@localhost:5433/netmekan",
  VALKEY_URL: "redis://localhost:6379",
  SESSION_SECRET: "a".repeat(32),
  CSRF_SECRET: "b".repeat(32),
  APP_ENCRYPTION_KEY: "c".repeat(64),
  IP_HASH_SALT: "d".repeat(16),
} satisfies NodeJS.ProcessEnv;

describe("parseEnv", () => {
  it("applies development defaults", () => {
    const env = parseEnv({ ...validEnv });
    expect(env.NODE_ENV).toBe("development");
    expect(env.SERVICE_NAME).toBe("api");
    expect(env.API_PORT).toBe(4000);
    expect(env.SMTP_PORT).toBe(1025);
    expect(env.SMTP_SECURE).toBe(false);
    expect(env.QUEUE_PREFIX).toBe("netmekan");
  });

  it("coerces ports and boolean strings", () => {
    const env = parseEnv({
      ...validEnv,
      API_PORT: "4100",
      SMTP_SECURE: "true",
    });
    expect(env.API_PORT).toBe(4100);
    expect(env.SMTP_SECURE).toBe(true);
  });

  it("rejects a missing database URL", () => {
    const { DATABASE_URL: _databaseUrl, ...withoutDb } = validEnv;
    expect(() => parseEnv(withoutDb)).toThrow(ConfigValidationError);
  });

  it("rejects a short session secret", () => {
    expect(() => parseEnv({ ...validEnv, SESSION_SECRET: "too-short" })).toThrow(/SESSION_SECRET/);
  });

  it("requires a 32-byte hex encryption key", () => {
    expect(() => parseEnv({ ...validEnv, APP_ENCRYPTION_KEY: "not-hex" })).toThrow(
      /APP_ENCRYPTION_KEY/,
    );
  });

  it("rejects an invalid port", () => {
    expect(() => parseEnv({ ...validEnv, API_PORT: "99999" })).toThrow(/API_PORT/);
  });
});
