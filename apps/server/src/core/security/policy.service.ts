import { Injectable, Logger } from "@nestjs/common";
import { PrismaService } from "../database/prisma.service.js";
import { ValkeyService } from "../valkey/valkey.service.js";

const CACHE_TTL_SECONDS = 60;

@Injectable()
export class PolicyService {
  private readonly logger = new Logger(PolicyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly valkey: ValkeyService,
  ) {}

  async can(roleId: string, permission: string): Promise<boolean> {
    const permissions = await this.permissionsForRole(roleId);
    return permissions.includes(permission);
  }

  private async permissionsForRole(roleId: string): Promise<string[]> {
    const cacheKey = `policy:role:${roleId}`;

    try {
      const cached = await this.valkey.connection.get(cacheKey);
      if (cached) return JSON.parse(cached) as string[];
    } catch {
      // Cache is an optimisation.
    }

    try {
      const rows = await this.prisma.rolePermission.findMany({
        where: { roleId },
        select: { permissionKey: true },
      });
      const permissions = rows.map((row) => row.permissionKey);
      try {
        await this.valkey.connection.set(
          cacheKey,
          JSON.stringify(permissions),
          "EX",
          CACHE_TTL_SECONDS,
        );
      } catch {
        // Ignore cache failures.
      }
      return permissions;
    } catch (error: unknown) {
      this.logger.error(
        `Policy lookup failed: ${error instanceof Error ? error.message : "unknown"}`,
      );
      return [];
    }
  }
}
