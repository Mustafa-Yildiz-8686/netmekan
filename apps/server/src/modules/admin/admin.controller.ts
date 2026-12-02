import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  AdminUserQuerySchema,
  AdminUpdateUserSchema,
  ToggleFlagSchema,
  type AdminDashboardResponse,
  type AdminFlagsResponse,
  type AdminUserDetail,
  type AdminUserListResponse,
  type AdminUserQuery,
  type AdminUpdateUser,
  type AuditLogResponse,
  type ToggleFlag,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { RequirePermission } from "../../core/security/auth.decorators.js";
import { AdminService } from "./admin.service.js";

@Controller()
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @RequirePermission("user:read")
  @Get("admin/dashboard")
  dashboard(@Req() request: FastifyRequest): Promise<AdminDashboardResponse> {
    return this.admin.dashboard(request.auth!);
  }

  @RequirePermission("user:read")
  @Get("admin/users")
  users(
    @Query(new ZodValidationPipe(AdminUserQuerySchema)) query: AdminUserQuery,
    @Req() request: FastifyRequest,
  ): Promise<AdminUserListResponse> {
    return this.admin.users(request.auth!, query);
  }

  @RequirePermission("user:read")
  @Get("admin/users/:id")
  user(@Param("id") userId: string, @Req() request: FastifyRequest): Promise<AdminUserDetail> {
    return this.admin.user(request.auth!, userId);
  }

  @RequirePermission("user:read")
  @Patch("admin/users/:id")
  updateUser(
    @Param("id") userId: string,
    @Body(new ZodValidationPipe(AdminUpdateUserSchema)) input: AdminUpdateUser,
    @Req() request: FastifyRequest,
  ): Promise<AdminUserDetail> {
    return this.admin.updateUser(request.auth!, userId, input);
  }

  @RequirePermission("user:read")
  @Get("admin/flags")
  flags(@Req() request: FastifyRequest): Promise<AdminFlagsResponse> {
    return this.admin.flags(request.auth!);
  }

  @RequirePermission("user:read")
  @Post("admin/flags/:key")
  @HttpCode(200)
  toggleFlag(
    @Param("key") key: string,
    @Body(new ZodValidationPipe(ToggleFlagSchema)) input: ToggleFlag,
    @Req() request: FastifyRequest,
  ): Promise<AdminFlagsResponse> {
    return this.admin.toggleFlag(request.auth!, key, input.enabled);
  }

  @RequirePermission("user:read")
  @Get("admin/audit")
  audit(
    @Req() request: FastifyRequest,
    @Query("cursor") cursor?: string,
  ): Promise<AuditLogResponse> {
    return this.admin.auditLog(request.auth!, cursor);
  }

  @RequirePermission("user:read")
  @Get("admin/metrics")
  metrics(@Req() request: FastifyRequest): Promise<{ items: unknown[] }> {
    return this.admin.metrics(request.auth!);
  }
}
