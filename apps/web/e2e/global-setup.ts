import { Redis } from "ioredis";

/**
 * E2E runs repeatedly on the same development machine. Clear only rate-limit
 * keys so a previous run cannot exhaust the registration/login windows; never
 * touch sessions, caches or queue data.
 */
export default async function globalSetup(): Promise<void> {
  const redis = new Redis(process.env.VALKEY_URL ?? "redis://localhost:6379", {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });

  try {
    await redis.connect();
    const keys = [...(await redis.keys("rl:*")), ...(await redis.keys("counter:*"))];
    if (keys.length > 0) await redis.del(...keys);
  } catch {
    // The stack may not be running; Playwright will report the real failure.
  } finally {
    redis.disconnect();
  }
}
