import { z } from "zod";

export const BoardTypeSchema = z.enum(["discussion", "qa", "debate", "news", "announcement"]);
export type BoardType = z.infer<typeof BoardTypeSchema>;

export const ThreadStatusSchema = z.enum(["open", "locked", "archived"]);
export type ThreadStatus = z.infer<typeof ThreadStatusSchema>;

export const ReactionKindSchema = z.enum(["like", "thanks", "funny", "informative", "disagree"]);
export type ReactionKind = z.infer<typeof ReactionKindSchema>;

export const ReactionTargetSchema = z.enum(["post", "thread"]);
export type ReactionTarget = z.infer<typeof ReactionTargetSchema>;

export const SubscriptionLevelSchema = z.enum(["watching", "tracking", "normal", "muted"]);
export type SubscriptionLevel = z.infer<typeof SubscriptionLevelSchema>;

export const BoardSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  type: BoardTypeSchema,
  threadCount: z.number().int().nonnegative(),
  postCount: z.number().int().nonnegative(),
  lastPostAt: z.iso.datetime().nullable(),
});
export type BoardSummary = z.infer<typeof BoardSummarySchema>;

export const ForumCategorySchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  boards: z.array(BoardSummarySchema),
});
export type ForumCategory = z.infer<typeof ForumCategorySchema>;

export const ForumIndexResponseSchema = z.object({
  categories: z.array(ForumCategorySchema),
});
export type ForumIndexResponse = z.infer<typeof ForumIndexResponseSchema>;

export const ForumAuthorSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  trustLevel: z.number().int().min(0).max(4),
});
export type ForumAuthor = z.infer<typeof ForumAuthorSchema>;

export const TagSchema = z.object({ slug: z.string(), name: z.string() });
export type Tag = z.infer<typeof TagSchema>;

export const ThreadSummarySchema = z.object({
  id: z.string(),
  publicId: z.string(),
  title: z.string(),
  excerpt: z.string(),
  board: z.object({ slug: z.string(), name: z.string() }),
  author: ForumAuthorSchema,
  status: ThreadStatusSchema,
  isPinned: z.boolean(),
  isHeld: z.boolean(),
  replyCount: z.number().int().nonnegative(),
  viewCount: z.number().int().nonnegative(),
  lastPostAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  tags: z.array(TagSchema),
  hasPoll: z.boolean(),
});
export type ThreadSummary = z.infer<typeof ThreadSummarySchema>;

export const ForumLatestResponseSchema = z.object({
  items: z.array(ThreadSummarySchema),
});
export type ForumLatestResponse = z.infer<typeof ForumLatestResponseSchema>;

export const ThreadListResponseSchema = z.object({
  board: BoardSummarySchema,
  items: z.array(ThreadSummarySchema),
  page: z.number().int().positive(),
  pageCount: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});
export type ThreadListResponse = z.infer<typeof ThreadListResponseSchema>;

export const PollOptionViewSchema = z.object({
  id: z.string(),
  label: z.string(),
  voteCount: z.number().int().nonnegative(),
  percentage: z.number().min(0).max(100),
});
export type PollOptionView = z.infer<typeof PollOptionViewSchema>;

export const PollViewSchema = z.object({
  id: z.string(),
  question: z.string(),
  isMultiple: z.boolean(),
  isAnonymous: z.boolean(),
  closesAt: z.iso.datetime().nullable(),
  totalVotes: z.number().int().nonnegative(),
  hasVoted: z.boolean(),
  canVote: z.boolean(),
  options: z.array(PollOptionViewSchema),
});
export type PollView = z.infer<typeof PollViewSchema>;

export const PostViewSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  postNumber: z.number().int().positive(),
  bodyMd: z.string(),
  bodyHtml: z.string(),
  author: ForumAuthorSchema,
  createdAt: z.iso.datetime(),
  editedAt: z.iso.datetime().nullable(),
  deleted: z.boolean(),
  replyToPostNumber: z.number().int().positive().nullable(),
  reactions: z.array(
    z.object({
      kind: ReactionKindSchema,
      count: z.number().int().nonnegative(),
      reacted: z.boolean(),
    }),
  ),
  reactionCount: z.number().int().nonnegative(),
  isBookmarked: z.boolean(),
});
export type PostView = z.infer<typeof PostViewSchema>;

export const ThreadDetailResponseSchema = z.object({
  thread: ThreadSummarySchema.extend({
    board: z.object({ slug: z.string(), name: z.string(), rulesMd: z.string().nullable() }),
  }),
  posts: z.array(PostViewSchema),
  page: z.number().int().positive(),
  pageCount: z.number().int().nonnegative(),
  poll: PollViewSchema.nullable(),
  subscription: SubscriptionLevelSchema.nullable(),
  isBookmarked: z.boolean(),
  canModerate: z.boolean(),
});
export type ThreadDetailResponse = z.infer<typeof ThreadDetailResponseSchema>;

export const PollInputSchema = z.object({
  question: z.string().min(5).max(200).trim(),
  options: z.array(z.string().min(1).max(100).trim()).min(2).max(10),
  isMultiple: z.boolean().default(false),
  isAnonymous: z.boolean().default(false),
  closesAt: z.iso.datetime().nullable().optional(),
});
export type PollInput = z.infer<typeof PollInputSchema>;

export const CreateThreadRequestSchema = z.object({
  boardSlug: z.string().min(1).max(80),
  title: z.string().min(10).max(150).trim(),
  bodyMd: z.string().min(1).max(50_000),
  tags: z.array(z.string().min(1).max(30)).max(5).default([]),
  poll: PollInputSchema.nullable().optional(),
});
export type CreateThreadRequest = z.infer<typeof CreateThreadRequestSchema>;

export const CreateThreadResponseSchema = z.object({
  publicId: z.string(),
  slug: z.string(),
  held: z.boolean(),
});
export type CreateThreadResponse = z.infer<typeof CreateThreadResponseSchema>;

export const CreatePostRequestSchema = z.object({
  bodyMd: z.string().min(1).max(50_000),
  replyToPostId: z.string().optional(),
});
export type CreatePostRequest = z.infer<typeof CreatePostRequestSchema>;

export const UpdateContentRequestSchema = z.object({
  bodyMd: z.string().min(1).max(50_000),
});
export type UpdateContentRequest = z.infer<typeof UpdateContentRequestSchema>;

export const PreviewRequestSchema = z.object({
  bodyMd: z.string().max(50_000),
});
export type PreviewRequest = z.infer<typeof PreviewRequestSchema>;

export const PreviewResponseSchema = z.object({ html: z.string() });
export type PreviewResponse = z.infer<typeof PreviewResponseSchema>;

export const PostRevisionViewSchema = z.object({
  id: z.string(),
  bodyHtml: z.string(),
  editedAt: z.iso.datetime(),
});
export type PostRevisionView = z.infer<typeof PostRevisionViewSchema>;

export const PostRevisionsResponseSchema = z.object({
  revisions: z.array(PostRevisionViewSchema),
});
export type PostRevisionsResponse = z.infer<typeof PostRevisionsResponseSchema>;

export const ReactionRequestSchema = z.object({
  targetType: ReactionTargetSchema,
  targetId: z.string(),
  kind: ReactionKindSchema,
});
export type ReactionRequest = z.infer<typeof ReactionRequestSchema>;

export const ReactionResponseSchema = z.object({
  reacted: z.boolean(),
  count: z.number().int().nonnegative(),
});
export type ReactionResponse = z.infer<typeof ReactionResponseSchema>;

export const BookmarkRequestSchema = z.object({
  targetType: ReactionTargetSchema,
  targetId: z.string(),
});
export type BookmarkRequest = z.infer<typeof BookmarkRequestSchema>;

export const SubscriptionRequestSchema = z.object({
  level: SubscriptionLevelSchema,
});
export type SubscriptionRequest = z.infer<typeof SubscriptionRequestSchema>;

export const ReadStateRequestSchema = z.object({
  lastReadPostNumber: z.number().int().min(0).max(1_000_000),
});
export type ReadStateRequest = z.infer<typeof ReadStateRequestSchema>;

export const VoteRequestSchema = z.object({
  optionIds: z.array(z.string()).min(1).max(20),
});
export type VoteRequest = z.infer<typeof VoteRequestSchema>;

export const ForumModerationRequestSchema = z.object({
  action: z.enum(["lock", "unlock", "pin", "unpin", "feature", "unfeature", "delete"]),
  reason: z.string().max(300).optional(),
});
export type ForumModerationRequest = z.infer<typeof ForumModerationRequestSchema>;

export const SearchQuerySchema = z.object({
  q: z.string().min(1).max(200),
  type: z.enum(["threads", "posts", "users"]).default("threads"),
  board: z.string().max(80).optional(),
  author: z.string().max(30).optional(),
  sort: z.enum(["relevance", "newest"]).default("relevance"),
  cursor: z.string().max(64).optional(),
});
export type SearchQuery = z.infer<typeof SearchQuerySchema>;

export const SearchThreadHitSchema = ThreadSummarySchema.extend({
  rank: z.number(),
  headline: z.string(),
});
export type SearchThreadHit = z.infer<typeof SearchThreadHitSchema>;

export const SearchPostHitSchema = z.object({
  postId: z.string(),
  postNumber: z.number().int().positive(),
  threadPublicId: z.string(),
  threadTitle: z.string(),
  author: ForumAuthorSchema,
  createdAt: z.iso.datetime(),
  headline: z.string(),
  rank: z.number(),
});
export type SearchPostHit = z.infer<typeof SearchPostHitSchema>;

export const SearchUserHitSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  trustLevel: z.number().int().min(0).max(4),
  reputation: z.number().int(),
});
export type SearchUserHit = z.infer<typeof SearchUserHitSchema>;

export const SearchResponseSchema = z.object({
  type: z.enum(["threads", "posts", "users"]),
  threads: z.array(SearchThreadHitSchema),
  posts: z.array(SearchPostHitSchema),
  users: z.array(SearchUserHitSchema),
  nextCursor: z.string().nullable(),
});
export type SearchResponse = z.infer<typeof SearchResponseSchema>;

export const ForumErrorCodes = {
  boardNotFound: "forum.board_not_found",
  threadNotFound: "forum.thread_not_found",
  postNotFound: "forum.post_not_found",
  locked: "forum.locked",
  forbidden: "forum.forbidden",
  rateLimited: "forum.rate_limited",
  pollClosed: "forum.poll_closed",
  alreadyVoted: "forum.already_voted",
  invalidPoll: "forum.invalid_poll",
} as const;
