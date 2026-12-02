import { describe, expect, it, vi } from "vitest";
import { HealthService } from "./health.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { ValkeyService } from "../valkey/valkey.service.js";

function buildService(dbPing: () => Promise<number>, valkeyPing: () => Promise<number>) {
  const prisma = { ping: vi.fn(dbPing) } as unknown as PrismaService;
  const valkey = { ping: vi.fn(valkeyPing) } as unknown as ValkeyService;
  return new HealthService(prisma, valkey);
}

describe("HealthService", () => {
  it("reports ready when both dependencies answer", async () => {
    const service = buildService(
      async () => 1.2,
      async () => 0.4,
    );
    const result = await service.readiness("api");
    expect(result.status).toBe("ready");
    expect(result.checks.database).toEqual({ status: "up", latencyMs: 1.2 });
    expect(result.checks.valkey).toEqual({ status: "up", latencyMs: 0.4 });
  });

  it("reports degraded when the database is down", async () => {
    const service = buildService(
      async () => {
        throw new Error("connection refused");
      },
      async () => 0.4,
    );
    const result = await service.readiness("api");
    expect(result.status).toBe("degraded");
    expect(result.checks.database).toEqual({
      status: "down",
      latencyMs: null,
      error: "database unavailable",
    });
  });

  it("reports degraded when Valkey is down", async () => {
    const service = buildService(
      async () => 1,
      async () => {
        throw new Error("not ready");
      },
    );
    const result = await service.readiness("api");
    expect(result.status).toBe("degraded");
    expect(result.checks.valkey.status).toBe("down");
  });

  it("returns a liveness payload without touching dependencies", () => {
    const service = buildService(
      async () => {
        throw new Error("should not be called");
      },
      async () => {
        throw new Error("should not be called");
      },
    );
    const result = service.liveness("api");
    expect(result.status).toBe("ok");
    expect(result.service).toBe("api");
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});
