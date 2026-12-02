import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppConfigService } from "../config/app-config.service.js";
import { BreachService } from "./breach.service.js";

function config(enabled: boolean): AppConfigService {
  return { env: { HIBP_ENABLED: enabled } } as AppConfigService;
}

describe("BreachService", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("finds a breached password using k-anonymity", async () => {
    const password = "breached-password-123";
    const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => `${suffix}:42\r\n0000000000000000000000000000000000A:1`,
    });
    vi.stubGlobal("fetch", fetchMock);

    const service = new BreachService(config(true));
    await expect(service.isBreached(password)).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.pwnedpasswords.com/range/${prefix}`,
      expect.anything(),
    );
  });

  it("accepts a password that is not in the range response", async () => {
    const password = "unique-password-xyz";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        text: async () => "0000000000000000000000000000000000A:1",
      }),
    );

    const service = new BreachService(config(true));
    await expect(service.isBreached(password)).resolves.toBe(false);
  });

  it("does not call the network when HIBP is disabled", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const service = new BreachService(config(false));
    await expect(service.isBreached("anything")).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails open when the API is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));

    const service = new BreachService(config(true));
    await expect(service.isBreached("some-password")).resolves.toBe(false);
  });
});
