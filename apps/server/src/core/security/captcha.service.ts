import { Injectable, Logger } from "@nestjs/common";
import { AppConfigService } from "../config/app-config.service.js";

interface TurnstileResponse {
  success?: boolean;
  "error-codes"?: string[];
}

@Injectable()
export class CaptchaService {
  private readonly logger = new Logger(CaptchaService.name);

  constructor(private readonly config: AppConfigService) {}

  async verify(token: string | undefined, remoteIp?: string): Promise<boolean> {
    if (!token) return false;

    // Development UI sends this sentinel; Cloudflare's public test keys are also
    // configured in .env. Production must set real keys and remove the bypass.
    if (this.config.appEnv === "development" && token === "dev-bypass") return true;

    const body = new URLSearchParams({
      secret: this.config.env.TURNSTILE_SECRET,
      response: token,
    });
    if (remoteIp) body.set("remoteip", remoteIp);

    try {
      const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        body,
        signal: AbortSignal.timeout(5_000),
      });
      const payload = (await response.json()) as TurnstileResponse;
      if (!payload.success) {
        this.logger.warn(`Turnstile rejected: ${payload["error-codes"]?.join(",") ?? "unknown"}`);
      }
      return payload.success === true;
    } catch (error: unknown) {
      this.logger.warn(
        `Turnstile verification failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
      return false;
    }
  }
}
