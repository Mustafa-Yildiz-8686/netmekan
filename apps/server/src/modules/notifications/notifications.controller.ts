import { Body, Controller, Get, HttpCode, Post, Put, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  MarkReadRequestSchema,
  NotificationQuerySchema,
  UpdateNotificationPreferencesSchema,
  type MarkReadRequest,
  type NotificationListResponse,
  type NotificationPreferencesResponse,
  type NotificationQuery,
  type UnreadCountResponse,
  type UpdateNotificationPreferences,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { NotificationsService } from "./notifications.service.js";

@Controller()
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @RequirePermission("user:read")
  @Get("notifications")
  list(
    @Query(new ZodValidationPipe(NotificationQuerySchema)) query: NotificationQuery,
    @Req() request: FastifyRequest,
  ): Promise<NotificationListResponse> {
    return this.notifications.list(request.auth!.user.id, query);
  }

  @Public()
  @Get("notifications/unread-count")
  async unread(@Req() request: FastifyRequest): Promise<UnreadCountResponse> {
    if (!request.auth) return { count: 0 };
    return { count: await this.notifications.unreadCount(request.auth.user.id) };
  }

  @RequirePermission("user:update")
  @Post("notifications/read")
  @HttpCode(200)
  markRead(
    @Body(new ZodValidationPipe(MarkReadRequestSchema)) input: MarkReadRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ count: number }> {
    return this.notifications.markRead(request.auth!.user.id, input.ids, input.all);
  }

  @RequirePermission("user:read")
  @Get("me/notification-preferences")
  preferences(@Req() request: FastifyRequest): Promise<NotificationPreferencesResponse> {
    return this.notifications.preferences(request.auth!.user.id);
  }

  @RequirePermission("user:update")
  @Put("me/notification-preferences")
  updatePreferences(
    @Body(new ZodValidationPipe(UpdateNotificationPreferencesSchema))
    input: UpdateNotificationPreferences,
    @Req() request: FastifyRequest,
  ): Promise<NotificationPreferencesResponse> {
    return this.notifications.updatePreferences(request.auth!.user.id, input);
  }
}
