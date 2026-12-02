import { Injectable } from "@nestjs/common";
import { parseEnv, type AppEnv } from "./env.schema.js";

@Injectable()
export class AppConfigService {
  readonly env: AppEnv;

  constructor() {
    // parseEnv throws ConfigValidationError: the process must not start with
    // an invalid configuration.
    this.env = parseEnv(process.env);
  }

  get nodeEnv(): AppEnv["NODE_ENV"] {
    return this.env.NODE_ENV;
  }

  get appEnv(): AppEnv["APP_ENV"] {
    return this.env.APP_ENV;
  }

  get serviceName(): AppEnv["SERVICE_NAME"] {
    return this.env.SERVICE_NAME;
  }

  get isProduction(): boolean {
    return this.env.NODE_ENV === "production";
  }

  get appUrl(): string {
    return this.env.APP_URL;
  }

  get apiPort(): number {
    return this.env.API_PORT;
  }

  get realtimePort(): number {
    return this.env.REALTIME_PORT;
  }

  get databaseUrl(): string {
    return this.env.DATABASE_URL;
  }

  get valkeyUrl(): string {
    return this.env.VALKEY_URL;
  }

  get logLevel(): AppEnv["LOG_LEVEL"] {
    return this.env.LOG_LEVEL;
  }

  get queuePrefix(): string {
    return this.env.QUEUE_PREFIX;
  }

  get sessionCookieName(): string {
    return this.env.SESSION_COOKIE_NAME;
  }

  get csrfCookieName(): string {
    return this.env.CSRF_COOKIE_NAME;
  }

  get cookieSecure(): boolean {
    return this.env.COOKIE_SECURE;
  }

  get csrfSecret(): string {
    return this.env.CSRF_SECRET;
  }

  get ipHashSalt(): string {
    return this.env.IP_HASH_SALT;
  }

  get sessionIdleSeconds(): number {
    return this.env.SESSION_IDLE_SECONDS;
  }

  get sessionShortIdleSeconds(): number {
    return this.env.SESSION_SHORT_IDLE_SECONDS;
  }

  get sessionAbsoluteSeconds(): number {
    return this.env.SESSION_ABSOLUTE_SECONDS;
  }

  get registrationMode(): "open" | "invite" | "closed" {
    return this.env.REGISTRATION_MODE;
  }

  get termsVersion(): string {
    return this.env.TERMS_VERSION;
  }

  get privacyVersion(): string {
    return this.env.PRIVACY_VERSION;
  }
}
