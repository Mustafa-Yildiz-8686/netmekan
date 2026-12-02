import { Injectable, Logger } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { ValkeyService } from "../valkey/valkey.service.js";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const SLIDING_WINDOW_SCRIPT = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
redis.call("ZREMRANGEBYSCORE", key, 0, now - window)
local count = redis.call("ZCARD", key)
if count >= limit then
  redis.call("PEXPIRE", key, window)
  return {0, count}
end
redis.call("ZADD", key, now, member)
redis.call("PEXPIRE", key, window)
return {1, count + 1}
`;

/**
 * Valkey-backed sliding window limiter. The sorted set holds request timestamps;
 * old members are removed on every check, so the window actually slides.
 * If Valkey is unavailable we fail open and log: availability of login matters,
 * and readiness already reports the dependency as down.
 */
@Injectable()
export class RateLimitService {
  private readonly logger = new Logger(RateLimitService.name);

  constructor(private readonly valkey: ValkeyService) {}

  async consume(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
    const now = Date.now();
    try {
      const result = (await this.valkey.connection.eval(
        SLIDING_WINDOW_SCRIPT,
        1,
        `rl:${key}`,
        now,
        windowSeconds * 1_000,
        limit,
        `${now}-${randomUUID()}`,
      )) as [number, number];

      const allowed = Number(result[0]) === 1;
      const count = Number(result[1]);
      return {
        allowed,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds: allowed ? 0 : windowSeconds,
      };
    } catch (error: unknown) {
      this.logger.warn(
        `Rate limiter unavailable, allowing request: ${error instanceof Error ? error.message : "unknown"}`,
      );
      return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
    }
  }

  async getCounter(key: string): Promise<number> {
    try {
      const value = await this.valkey.connection.get(`counter:${key}`);
      return value ? Number.parseInt(value, 10) : 0;
    } catch {
      return 0;
    }
  }

  async increment(key: string, ttlSeconds: number): Promise<number> {
    try {
      const value = await this.valkey.connection.incr(`counter:${key}`);
      await this.valkey.connection.expire(`counter:${key}`, ttlSeconds);
      return value;
    } catch {
      return 0;
    }
  }

  async reset(key: string): Promise<void> {
    try {
      await this.valkey.connection.del(`counter:${key}`);
    } catch {
      // Best effort.
    }
  }
}
