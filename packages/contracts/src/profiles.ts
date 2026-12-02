import { z } from "zod";

export const DmPolicySchema = z.enum(["everyone", "following", "nobody"]);
export type DmPolicy = z.infer<typeof DmPolicySchema>;

export const ProfileLinkSchema = z.object({
  label: z.string().min(1).max(40).trim(),
  url: z.url().max(500),
});
export type ProfileLink = z.infer<typeof ProfileLinkSchema>;

export const ProfileUpdateSchema = z.object({
  displayName: z.string().min(2).max(40).trim().optional(),
  bio: z.string().max(500).nullable().optional(),
  pronouns: z.string().max(40).nullable().optional(),
  location: z.string().max(80).nullable().optional(),
  website: z.url().max(300).nullable().optional(),
  links: z.array(ProfileLinkSchema).max(5).optional(),
  signature: z.string().max(300).nullable().optional(),
  showOnlineStatus: z.boolean().optional(),
  showLastSeen: z.boolean().optional(),
  showFollowers: z.boolean().optional(),
  profileVisible: z.boolean().optional(),
  hideFromSearch: z.boolean().optional(),
  dmPolicy: DmPolicySchema.optional(),
});
export type ProfileUpdate = z.infer<typeof ProfileUpdateSchema>;

export const ProfileViewerSchema = z.object({
  isSelf: z.boolean(),
  isFollowing: z.boolean(),
  isMuted: z.boolean(),
  isBlockedByMe: z.boolean(),
  hasBlockedMe: z.boolean(),
  canDm: z.boolean(),
});
export type ProfileViewer = z.infer<typeof ProfileViewerSchema>;

export const ProfileSettingsSchema = z.object({
  showOnlineStatus: z.boolean(),
  showLastSeen: z.boolean(),
  showFollowers: z.boolean(),
  profileVisible: z.boolean(),
  hideFromSearch: z.boolean(),
  dmPolicy: DmPolicySchema,
});
export type ProfileSettings = z.infer<typeof ProfileSettingsSchema>;

export const PublicProfileSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  username: z.string(),
  displayName: z.string(),
  bio: z.string().nullable(),
  pronouns: z.string().nullable(),
  location: z.string().nullable(),
  website: z.string().nullable(),
  links: z.array(ProfileLinkSchema),
  signature: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  trustLevel: z.number().int().min(0).max(4),
  reputation: z.number().int(),
  createdAt: z.iso.datetime(),
  lastSeenAt: z.iso.datetime().nullable(),
  online: z.boolean(),
  stats: z.object({
    followers: z.number().int().nonnegative(),
    following: z.number().int().nonnegative(),
    posts: z.number().int().nonnegative(),
  }),
  viewer: ProfileViewerSchema,
  settings: ProfileSettingsSchema.nullable(),
});
export type PublicProfile = z.infer<typeof PublicProfileSchema>;

export const MemberListItemSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  trustLevel: z.number().int().min(0).max(4),
  reputation: z.number().int(),
  createdAt: z.iso.datetime(),
});
export type MemberListItem = z.infer<typeof MemberListItemSchema>;

export const MemberListResponseSchema = z.object({
  items: z.array(MemberListItemSchema),
  nextCursor: z.string().nullable(),
});
export type MemberListResponse = z.infer<typeof MemberListResponseSchema>;

export const MuteRequestSchema = z.object({
  until: z.iso.datetime().nullable().optional(),
});
export type MuteRequest = z.infer<typeof MuteRequestSchema>;

export const MemberListQuerySchema = z.object({
  q: z.string().max(80).optional(),
  cursor: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type MemberListQuery = z.infer<typeof MemberListQuerySchema>;

export const DashboardResponseSchema = z.object({
  profileCompleteness: z.number().int().min(0).max(100),
  counts: z.object({
    followers: z.number().int().nonnegative(),
    following: z.number().int().nonnegative(),
    media: z.number().int().nonnegative(),
    unreadNotifications: z.number().int().nonnegative(),
  }),
  security: z.object({
    mfaEnabled: z.boolean(),
    activeSessions: z.number().int().nonnegative(),
    emailVerified: z.boolean(),
  }),
  recentMedia: z.array(
    z.object({
      id: z.string(),
      url: z.string(),
      purpose: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
});
export type DashboardResponse = z.infer<typeof DashboardResponseSchema>;

export const MediaPurposeSchema = z.enum(["avatar", "banner", "post"]);
export type MediaPurpose = z.infer<typeof MediaPurposeSchema>;

export const MediaUploadRequestSchema = z.object({
  purpose: MediaPurposeSchema,
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "image/avif"]),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(10 * 1024 * 1024),
  altText: z.string().max(300).optional(),
});
export type MediaUploadRequest = z.infer<typeof MediaUploadRequestSchema>;

export const MediaUploadResponseSchema = z.object({
  id: z.string(),
  uploadUrl: z.string(),
  expiresAt: z.iso.datetime(),
});
export type MediaUploadResponse = z.infer<typeof MediaUploadResponseSchema>;

export const MediaStatusSchema = z.enum(["pending", "processing", "ready", "failed"]);
export type MediaStatus = z.infer<typeof MediaStatusSchema>;

export const MediaUploadStatusSchema = z.object({
  id: z.string(),
  status: MediaStatusSchema,
  url: z.string().nullable(),
  error: z.string().nullable(),
});
export type MediaUploadStatus = z.infer<typeof MediaUploadStatusSchema>;

export const ProfileStatsSchema = z.object({
  posts: z.number().int().nonnegative(),
});
export type ProfileStats = z.infer<typeof ProfileStatsSchema>;
