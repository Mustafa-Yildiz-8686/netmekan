import { z } from "zod";

export const ReportReasonSchema = z.enum([
  "spam",
  "harassment",
  "hate",
  "sexual",
  "violence",
  "illegal",
  "personal_data",
  "copyright",
  "impersonation",
  "scam",
  "other",
]);
export type ReportReason = z.infer<typeof ReportReasonSchema>;

export const ReportStatusSchema = z.enum(["open", "triaged", "actioned", "dismissed"]);
export type ReportStatus = z.infer<typeof ReportStatusSchema>;

export const CreateReportRequestSchema = z.object({
  targetType: z.enum(["post", "thread", "user", "profile"]),
  targetId: z.string().min(1).max(64),
  reason: ReportReasonSchema,
  details: z.string().max(2000).optional(),
});
export type CreateReportRequest = z.infer<typeof CreateReportRequestSchema>;

export const ReportViewSchema = z.object({
  id: z.string(),
  reporter: z.object({ id: z.string(), username: z.string(), displayName: z.string() }),
  targetType: z.string(),
  targetId: z.string(),
  reason: ReportReasonSchema,
  details: z.string().nullable(),
  status: ReportStatusSchema,
  assignee: z.object({ id: z.string(), username: z.string() }).nullable(),
  resolution: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type ReportView = z.infer<typeof ReportViewSchema>;

export const ReportQueueResponseSchema = z.object({
  items: z.array(ReportViewSchema),
  nextCursor: z.string().nullable(),
});
export type ReportQueueResponse = z.infer<typeof ReportQueueResponseSchema>;

export const ReportActionSchema = z.object({
  action: z.enum(["claim", "resolve", "dismiss"]),
  resolution: z.string().max(2000).optional(),
});
export type ReportAction = z.infer<typeof ReportActionSchema>;

export const SanctionTypeSchema = z.enum(["note", "warning", "mute", "suspension", "ban"]);
export type SanctionType = z.infer<typeof SanctionTypeSchema>;

export const CreateSanctionSchema = z.object({
  userId: z.string(),
  type: SanctionTypeSchema,
  reason: z.string().min(3).max(2000),
  rule: z.string().max(200).optional(),
  points: z.number().int().min(0).max(1000).default(0),
  endsAt: z.iso.datetime().nullable().optional(),
});
export type CreateSanction = z.infer<typeof CreateSanctionSchema>;

export const SanctionViewSchema = z.object({
  id: z.string(),
  type: SanctionTypeSchema,
  reason: z.string(),
  rule: z.string().nullable(),
  points: z.number().int(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime().nullable(),
  revokedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type SanctionView = z.infer<typeof SanctionViewSchema>;

export const WordFilterActionSchema = z.enum(["block", "flag", "replace"]);
export type WordFilterAction = z.infer<typeof WordFilterActionSchema>;

export const WordFilterSchema = z.object({
  id: z.string(),
  pattern: z.string(),
  action: WordFilterActionSchema,
  scope: z.enum(["global", "board"]),
  boardId: z.string().nullable(),
  replacement: z.string().nullable(),
});
export type WordFilter = z.infer<typeof WordFilterSchema>;

export const CreateWordFilterSchema = z.object({
  pattern: z.string().min(2).max(100),
  action: WordFilterActionSchema,
  scope: z.enum(["global", "board"]).default("global"),
  boardId: z.string().nullable().optional(),
  replacement: z.string().max(100).nullable().optional(),
});
export type CreateWordFilter = z.infer<typeof CreateWordFilterSchema>;

export const HeldItemSchema = z.object({
  id: z.string(),
  kind: z.enum(["thread", "post"]),
  title: z.string().nullable(),
  bodyHtml: z.string(),
  author: z.object({ id: z.string(), username: z.string(), displayName: z.string() }),
  createdAt: z.iso.datetime(),
  threadPublicId: z.string().nullable(),
});
export type HeldItem = z.infer<typeof HeldItemSchema>;

export const HeldQueueResponseSchema = z.object({ items: z.array(HeldItemSchema) });
export type HeldQueueResponse = z.infer<typeof HeldQueueResponseSchema>;

export const HeldActionSchema = z.object({
  action: z.enum(["approve", "delete"]),
  reason: z.string().max(500).optional(),
});
export type HeldAction = z.infer<typeof HeldActionSchema>;

export const AdminKpiSchema = z.object({
  usersTotal: z.number().int().nonnegative(),
  usersToday: z.number().int().nonnegative(),
  users7d: z.number().int().nonnegative(),
  threadsTotal: z.number().int().nonnegative(),
  threadsToday: z.number().int().nonnegative(),
  postsTotal: z.number().int().nonnegative(),
  postsToday: z.number().int().nonnegative(),
  reportsOpen: z.number().int().nonnegative(),
  heldThreads: z.number().int().nonnegative(),
  heldPosts: z.number().int().nonnegative(),
  sanctionsActive: z.number().int().nonnegative(),
});
export type AdminKpi = z.infer<typeof AdminKpiSchema>;

export const AdminDashboardResponseSchema = z.object({
  kpis: AdminKpiSchema,
  recentAudit: z.array(
    z.object({
      id: z.string(),
      action: z.string(),
      actorId: z.string().nullable(),
      targetType: z.string().nullable(),
      targetId: z.string().nullable(),
      createdAt: z.iso.datetime(),
    }),
  ),
});
export type AdminDashboardResponse = z.infer<typeof AdminDashboardResponseSchema>;

export const DailyMetricViewSchema = z.object({
  date: z.string(),
  usersNew: z.number().int(),
  usersActive: z.number().int(),
  threads: z.number().int(),
  posts: z.number().int(),
  reportsOpen: z.number().int(),
  sanctions: z.number().int(),
});
export type DailyMetricView = z.infer<typeof DailyMetricViewSchema>;

export const AdminMetricsResponseSchema = z.object({
  items: z.array(DailyMetricViewSchema),
});
export type AdminMetricsResponse = z.infer<typeof AdminMetricsResponseSchema>;

export const AdminUserQuerySchema = z.object({
  q: z.string().max(120).optional(),
  cursor: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type AdminUserQuery = z.infer<typeof AdminUserQuerySchema>;

export const AdminUserSummarySchema = z.object({
  id: z.string(),
  email: z.string(),
  username: z.string(),
  displayName: z.string(),
  role: z.string(),
  status: z.string(),
  trustLevel: z.number().int(),
  reputation: z.number().int(),
  emailVerified: z.boolean(),
  createdAt: z.iso.datetime(),
  lastSeenAt: z.iso.datetime().nullable(),
});
export type AdminUserSummary = z.infer<typeof AdminUserSummarySchema>;

export const AdminUserListResponseSchema = z.object({
  items: z.array(AdminUserSummarySchema),
  nextCursor: z.string().nullable(),
});
export type AdminUserListResponse = z.infer<typeof AdminUserListResponseSchema>;

export const AdminUserDetailSchema = AdminUserSummarySchema.extend({
  activeSessions: z.number().int().nonnegative(),
  mfaEnabled: z.boolean(),
  sanctions: z.array(SanctionViewSchema),
  badges: z.array(
    z.object({ key: z.string(), nameTr: z.string(), nameEn: z.string(), tier: z.string() }),
  ),
  reportsAgainst: z.number().int().nonnegative(),
});
export type AdminUserDetail = z.infer<typeof AdminUserDetailSchema>;

export const AdminUpdateUserSchema = z.object({
  roleKey: z.enum(["member", "moderator", "admin", "owner"]).optional(),
  trustLevel: z.number().int().min(0).max(4).optional(),
  verifyEmail: z.boolean().optional(),
  badgeKey: z.string().optional(),
});
export type AdminUpdateUser = z.infer<typeof AdminUpdateUserSchema>;

export const FeatureFlagViewSchema = z.object({
  key: z.string(),
  enabled: z.boolean(),
  updatedBy: z.string().nullable(),
  updatedAt: z.iso.datetime(),
});
export type FeatureFlagView = z.infer<typeof FeatureFlagViewSchema>;

export const AdminFlagsResponseSchema = z.object({ flags: z.array(FeatureFlagViewSchema) });
export type AdminFlagsResponse = z.infer<typeof AdminFlagsResponseSchema>;

export const ToggleFlagSchema = z.object({ enabled: z.boolean() });
export type ToggleFlag = z.infer<typeof ToggleFlagSchema>;

export const AuditLogViewSchema = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  actorType: z.string(),
  action: z.string(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  ipHash: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type AuditLogView = z.infer<typeof AuditLogViewSchema>;

export const AuditLogResponseSchema = z.object({
  items: z.array(AuditLogViewSchema),
  nextCursor: z.string().nullable(),
});
export type AuditLogResponse = z.infer<typeof AuditLogResponseSchema>;

export const LegalRequestCreateSchema = z.object({
  requesterName: z.string().min(2).max(120),
  requesterEmail: z.email().max(254),
  organization: z.string().max(200).optional(),
  url: z.url().max(1000),
  claim: z.string().min(10).max(4000),
  details: z.string().max(4000).optional(),
});
export type LegalRequestCreate = z.infer<typeof LegalRequestCreateSchema>;

export const LegalRequestViewSchema = z.object({
  id: z.string(),
  requesterName: z.string(),
  requesterEmail: z.email(),
  organization: z.string().nullable(),
  url: z.string(),
  claim: z.string(),
  details: z.string().nullable(),
  status: z.enum(["open", "in_review", "actioned", "refused"]),
  deadline: z.iso.datetime().nullable(),
  resolution: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
export type LegalRequestView = z.infer<typeof LegalRequestViewSchema>;

export const LegalRequestListResponseSchema = z.object({ items: z.array(LegalRequestViewSchema) });
export type LegalRequestListResponse = z.infer<typeof LegalRequestListResponseSchema>;

export const LegalRequestActionSchema = z.object({
  status: z.enum(["in_review", "actioned", "refused"]),
  resolution: z.string().max(4000).optional(),
});
export type LegalRequestAction = z.infer<typeof LegalRequestActionSchema>;
