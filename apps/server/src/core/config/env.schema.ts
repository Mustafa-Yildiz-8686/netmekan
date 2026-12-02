import { z } from "zod";

const portNumber = z.coerce.number().int().min(1).max(65_535);
const booleanString = z
  .string()
  .default("false")
  .transform((value) => value.toLowerCase() === "true");

/**
 * Every environment variable the backend reads, validated at startup.
 * Fail fast: a missing or malformed variable stops the process before it can
 * serve a single request. Secrets are never logged.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_ENV: z.enum(["development", "staging", "production"]).default("development"),
  SERVICE_NAME: z.enum(["api", "realtime", "worker"]).default("api"),
  APP_URL: z.url().default("http://localhost:3000"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

  WEB_PORT: portNumber.default(3000),
  API_PORT: portNumber.default(4000),
  REALTIME_PORT: portNumber.default(4001),
  API_INTERNAL_URL: z.url().default("http://localhost:4000"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  VALKEY_URL: z.string().min(1, "VALKEY_URL is required"),

  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  CSRF_SECRET: z.string().min(32, "CSRF_SECRET must be at least 32 characters"),
  APP_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-f]{64}$/i, "APP_ENCRYPTION_KEY must be 64 hex characters (32 bytes)"),
  IP_HASH_SALT: z.string().min(16, "IP_HASH_SALT must be at least 16 characters"),

  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: portNumber.default(1025),
  SMTP_SECURE: booleanString,
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default("netmekan <no-reply@netmekan.localhost>"),

  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET_PUBLIC: z.string().optional(),
  S3_BUCKET_PRIVATE: z.string().optional(),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),

  QUEUE_PREFIX: z.string().default("netmekan"),
});

export type AppEnv = z.infer<typeof envSchema>;

export class ConfigValidationError extends Error {
  constructor(issues: string[]) {
    super(`Invalid environment configuration:\n${issues.join("\n")}`);
    this.name = "ConfigValidationError";
  }
}

export function parseEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => {
      const path = issue.path.join(".") || "(root)";
      return `  - ${path}: ${issue.message}`;
    });
    throw new ConfigValidationError(issues);
  }
  return result.data;
}
