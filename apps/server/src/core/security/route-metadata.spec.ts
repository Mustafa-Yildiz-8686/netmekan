import "reflect-metadata";
import { METHOD_METADATA, PATH_METADATA } from "@nestjs/common/constants";
import { describe, expect, it } from "vitest";
import { AuthController } from "../../modules/auth/auth.controller.js";
import { HealthController } from "../health/health.controller.js";
import { CspReportController } from "./csp-report.controller.js";
import { IS_PUBLIC_KEY, PERMISSION_KEY } from "./auth.decorators.js";

const CONTROLLERS = [HealthController, CspReportController, AuthController];

function isRoute(handler: object): boolean {
  return Reflect.getMetadata(PATH_METADATA, handler) !== undefined;
}

describe("route security metadata", () => {
  it("every controller method is @Public or declares a permission", () => {
    const missing: string[] = [];

    for (const controller of CONTROLLERS) {
      const classPublic = Reflect.getMetadata(IS_PUBLIC_KEY, controller) === true;
      const prototype = controller.prototype as unknown as Record<string, unknown>;

      for (const name of Object.getOwnPropertyNames(prototype)) {
        if (name === "constructor") continue;
        const handler = prototype[name];
        if (typeof handler !== "function" || !isRoute(handler)) continue;

        const isPublic = classPublic || Reflect.getMetadata(IS_PUBLIC_KEY, handler) === true;
        const permission = Reflect.getMetadata(PERMISSION_KEY, handler) as string | undefined;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as number | undefined;

        if (!isPublic && !permission) {
          missing.push(`${controller.name}.${name} (method ${String(method)})`);
        }
      }
    }

    expect(missing).toEqual([]);
  });
});
