import { Injectable, Logger } from "@nestjs/common";
import { createHash } from "node:crypto";
import { AppConfigService } from "../config/app-config.service.js";

const CACHE_TTL_MS = 24 * 60 * 60 * 1_000;
const MAX_CACHE_ENTRIES = 500;

interface CacheEntry {
  expiresAt: number;
  suffixes: Set<string>;
}

/**
 * Have I Been Pwned "Pwned Passwords" check using k-anonymity: only the first
 * five characters of the SHA-1 hash ever leave the server. Enabled with
 * HIBP_ENABLED. Fails open (allows the password) if the API is unreachable, so
 * an outage never blocks registration or password reset.
 */
@Injectable()
export class BreachService {
  private readonly logger = new Logger(BreachService.name);
  private readonly cache = new Map<string, CacheEntry>();

  constructor(private readonly config: AppConfigService) {}

  async isBreached(password: string): Promise<boolean> {
    if (!this.config.env.HIBP_ENABLED) return false;

    const hash = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);

    const suffixes = await this.range(prefix);
    if (!suffixes) return false;
    return suffixes.has(suffix);
  }

  private async range(prefix: string): Promise<Set<string> | null> {
    const cached = this.cache.get(prefix);
    if (cached && cached.expiresAt > Date.now()) return cached.suffixes;

    try {
      const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
        headers: {
          "Add-Padding": "true",
          "User-Agent": "netmekan-password-check",
        },
        signal: AbortSignal.timeout(3_000),
      });
      if (!response.ok) throw new Error(`HIBP responded ${response.status}`);

      const body = await response.text();
      const suffixes = new Set(
        body
          .split("\n")
          .map((line) => line.split(":")[0]?.trim().toUpperCase())
          .filter((value): value is string => Boolean(value)),
      );

      if (this.cache.size >= MAX_CACHE_ENTRIES) {
        const oldest = this.cache.keys().next().value;
        if (oldest) this.cache.delete(oldest);
      }
      this.cache.set(prefix, { expiresAt: Date.now() + CACHE_TTL_MS, suffixes });
      return suffixes;
    } catch (error: unknown) {
      this.logger.warn(
        `HIBP lookup failed; allowing password: ${error instanceof Error ? error.message : "unknown"}`,
      );
      return null;
    }
  }
}
