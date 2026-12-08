import { z } from "zod";

export const NotificationTypeSchema = z.enum([
  "reply",
  "quote",
  "mention",
  "reaction",
  "follow",
  "dm",
  "watched_thread",
  "watched_board",
  "mod",
  "system",
]);
export type NotificationType = z.infer<typeof NotificationTypeSchema>;

export const NotificationActorSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
});

export const NotificationViewSchema = z.object({
  id: z.string(),
  type: NotificationTypeSchema,
  actor: NotificationActorSchema.nullable(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  data: z.record(z.string(), z.unknown()).nullable(),
  readAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type NotificationView = z.infer<typeof NotificationViewSchema>;

export const NotificationListResponseSchema = z.object({
  items: z.array(NotificationViewSchema),
  nextCursor: z.string().nullable(),
  unreadCount: z.number().int().nonnegative(),
});
export type NotificationListResponse = z.infer<typeof NotificationListResponseSchema>;

export const NotificationQuerySchema = z.object({
  cursor: z.string().max(64).optional(),
  filter: z.enum(["all", "unread"]).default("all"),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type NotificationQuery = z.infer<typeof NotificationQuerySchema>;

export const UnreadCountResponseSchema = z.object({
  count: z.number().int().nonnegative(),
});
export type UnreadCountResponse = z.infer<typeof UnreadCountResponseSchema>;

export const MarkReadRequestSchema = z.object({
  ids: z.array(z.string()).max(100).optional(),
  all: z.boolean().optional(),
});
export type MarkReadRequest = z.infer<typeof MarkReadRequestSchema>;

export const NotificationChannelPreferenceSchema = z.object({
  inApp: z.boolean(),
  email: z.boolean(),
  push: z.boolean(),
});
export type NotificationChannelPreference = z.infer<typeof NotificationChannelPreferenceSchema>;

export const NotificationPreferencesResponseSchema = z.object({
  preferences: z.record(NotificationTypeSchema, NotificationChannelPreferenceSchema),
});
export type NotificationPreferencesResponse = z.infer<typeof NotificationPreferencesResponseSchema>;

export const UpdateNotificationPreferencesSchema = z.object({
  preferences: z.partialRecord(
    NotificationTypeSchema,
    NotificationChannelPreferenceSchema.partial(),
  ),
});
export type UpdateNotificationPreferences = z.infer<typeof UpdateNotificationPreferencesSchema>;
