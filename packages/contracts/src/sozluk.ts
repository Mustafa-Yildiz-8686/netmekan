import { z } from "zod";

export const SozlukAuthorSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  trustLevel: z.number().int(),
});
export type SozlukAuthor = z.infer<typeof SozlukAuthorSchema>;

export const SozlukTopicSummarySchema = z.object({
  id: z.string(),
  publicId: z.string(),
  title: z.string(),
  slug: z.string(),
  entryCount: z.number().int(),
  lastEntryAt: z.iso.datetime().nullable(),
  isFollowing: z.boolean().optional(),
});
export type SozlukTopicSummary = z.infer<typeof SozlukTopicSummarySchema>;

export const SozlukEntryViewSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  entryNumber: z.number().int(),
  bodyHtml: z.string(),
  author: SozlukAuthorSchema,
  favoriteCount: z.number().int(),
  isFavorited: z.boolean(),
  editedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  isNovice: z.boolean(),
});
export type SozlukEntryView = z.infer<typeof SozlukEntryViewSchema>;

export const SozlukTopicDetailSchema = z.object({
  topic: SozlukTopicSummarySchema,
  entries: z.array(SozlukEntryViewSchema),
  nextPage: z.number().int().nullable(),
  canWrite: z.boolean(),
  isModerator: z.boolean(),
});
export type SozlukTopicDetail = z.infer<typeof SozlukTopicDetailSchema>;

export const SozlukListResponseSchema = z.object({
  list: z.string(),
  items: z.array(SozlukTopicSummarySchema),
});
export type SozlukListResponse = z.infer<typeof SozlukListResponseSchema>;

export const SozlukListQuerySchema = z.object({
  list: z.enum(["gundem", "bugun", "debe", "random", "takip", "caylak"]).default("gundem"),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});
export type SozlukListQuery = z.infer<typeof SozlukListQuerySchema>;

export const SozlukTopicParamsSchema = z.object({
  slug: z.string().min(1).max(200),
});
export type SozlukTopicParams = z.infer<typeof SozlukTopicParamsSchema>;

export const SozlukTopicQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
  sort: z.enum(["oldest", "newest", "best"]).default("oldest"),
});
export type SozlukTopicQuery = z.infer<typeof SozlukTopicQuerySchema>;

export const CreateSozlukTopicSchema = z.object({
  title: z.string().min(1).max(80),
  firstEntry: z.string().min(10).max(10_000),
});
export type CreateSozlukTopic = z.infer<typeof CreateSozlukTopicSchema>;

export const CreateSozlukEntrySchema = z.object({
  bodyMd: z.string().min(10).max(10_000),
});
export type CreateSozlukEntry = z.infer<typeof CreateSozlukEntrySchema>;

export const UpdateSozlukEntrySchema = z.object({
  bodyMd: z.string().min(10).max(10_000),
});
export type UpdateSozlukEntry = z.infer<typeof UpdateSozlukEntrySchema>;

export const SozlukAutocompleteResponseSchema = z.object({
  items: z.array(SozlukTopicSummarySchema),
});
export type SozlukAutocompleteResponse = z.infer<typeof SozlukAutocompleteResponseSchema>;

export const KnowledgeSummarySchema = z.object({
  title: z.string(),
  extract: z.string(),
  url: z.string(),
  thumbnailUrl: z.string().nullable(),
  lang: z.string(),
  licence: z.string(),
});
export type KnowledgeSummary = z.infer<typeof KnowledgeSummarySchema>;

export const KnowledgePanelSchema = z.object({
  wikipedia: KnowledgeSummarySchema.nullable(),
  urbanUrl: z.string().nullable(),
});
export type KnowledgePanel = z.infer<typeof KnowledgePanelSchema>;
