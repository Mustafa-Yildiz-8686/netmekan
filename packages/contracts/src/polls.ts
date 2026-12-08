import { z } from "zod";

export const PollKindSchema = z.enum(["single", "multiple", "ranked"]);
export type PollKind = z.infer<typeof PollKindSchema>;

export const StandaloneStandalonePollOptionViewSchema = z.object({
  id: z.string(),
  label: z.string(),
  votes: z.number().int(),
  percentage: z.number(),
});
export type StandalonePollOptionView = z.infer<typeof StandaloneStandalonePollOptionViewSchema>;

export const IrvRoundViewSchema = z.object({
  counts: z.record(z.string(), z.number()),
  eliminated: z.string().nullable(),
});
export type IrvRoundView = z.infer<typeof IrvRoundViewSchema>;

export const StandaloneStandalonePollViewSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  question: z.string(),
  kind: PollKindSchema,
  maxChoices: z.number().int(),
  closesAt: z.iso.datetime().nullable(),
  resultsVisibility: z.enum(["always", "after_vote", "after_close"]),
  allowChange: z.boolean(),
  isAnonymous: z.boolean(),
  minTrustLevel: z.number().int(),
  author: z.object({ username: z.string(), displayName: z.string() }),
  createdAt: z.iso.datetime(),
  totalVotes: z.number().int(),
  options: z.array(StandaloneStandalonePollOptionViewSchema),
  myChoices: z.array(z.string()),
  resultsVisible: z.boolean(),
  isClosed: z.boolean(),
  irv: z
    .object({
      winner: z.string().nullable(),
      rounds: z.array(IrvRoundViewSchema),
    })
    .nullable(),
});
export type StandalonePollView = z.infer<typeof StandaloneStandalonePollViewSchema>;

export const PollListResponseSchema = z.object({
  items: z.array(StandaloneStandalonePollViewSchema),
  nextCursor: z.string().nullable(),
});
export type PollListResponse = z.infer<typeof PollListResponseSchema>;

export const PollListQuerySchema = z.object({
  cursor: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(30).default(20),
});
export type PollListQuery = z.infer<typeof PollListQuerySchema>;

export const CreatePollSchema = z
  .object({
    question: z.string().min(5).max(200).trim(),
    kind: PollKindSchema.default("single"),
    options: z.array(z.string().min(1).max(120).trim()).min(2).max(20),
    maxChoices: z.number().int().min(1).max(20).default(1),
    closesAt: z.iso.datetime().optional(),
    resultsVisibility: z.enum(["always", "after_vote", "after_close"]).default("after_vote"),
    allowChange: z.boolean().default(false),
    minTrustLevel: z.number().int().min(0).max(4).default(0),
  })
  .refine((value) => value.kind !== "multiple" || value.maxChoices <= value.options.length, {
    message: "maxChoices cannot exceed the number of options",
  });
export type CreatePoll = z.infer<typeof CreatePollSchema>;

export const VotePollSchema = z.object({
  optionIds: z.array(z.string()).min(1).max(20),
});
export type VotePoll = z.infer<typeof VotePollSchema>;

export const DebateSummarySchema = z.object({
  id: z.string(),
  publicId: z.string(),
  motion: z.string(),
  format: z.string(),
  topic: z.string().nullable(),
  status: z.enum(["scheduled", "live", "voting", "finished"]),
  startsAt: z.iso.datetime(),
  pro: z.object({ username: z.string(), displayName: z.string() }),
  con: z.object({ username: z.string(), displayName: z.string() }),
  currentRound: z.number().int(),
  roundDeadline: z.iso.datetime().nullable(),
  winnerSide: z.string().nullable(),
});
export type DebateSummary = z.infer<typeof DebateSummarySchema>;

export const DebateRoundViewSchema = z.object({
  id: z.string(),
  side: z.enum(["pro", "con"]),
  roundNo: z.number().int(),
  bodyHtml: z.string(),
  createdAt: z.iso.datetime(),
});
export type DebateRoundView = z.infer<typeof DebateRoundViewSchema>;

export const DebateVoteTallySchema = z.object({
  phase: z.enum(["pre", "post"]),
  pro: z.number().int(),
  con: z.number().int(),
  undecided: z.number().int(),
});
export type DebateVoteTally = z.infer<typeof DebateVoteTallySchema>;

export const DebateDetailSchema = z.object({
  debate: DebateSummarySchema,
  rounds: z.array(DebateRoundViewSchema),
  tallies: z.array(DebateVoteTallySchema),
  myPreVote: z.string().nullable(),
  myPostVote: z.string().nullable(),
  canVote: z.boolean(),
  canSubmit: z.boolean(),
  canManage: z.boolean(),
  mySide: z.enum(["pro", "con"]).nullable(),
  shift: z.object({ pro: z.number(), con: z.number(), winner: z.string().nullable() }).nullable(),
});
export type DebateDetail = z.infer<typeof DebateDetailSchema>;

export const DebateListResponseSchema = z.object({
  items: z.array(DebateSummarySchema),
});
export type DebateListResponse = z.infer<typeof DebateListResponseSchema>;

export const CreateDebateSchema = z.object({
  motion: z.string().min(10).max(240).trim(),
  format: z.enum(["oxford", "lincoln_douglas", "freeform"]).default("oxford"),
  topic: z.string().max(60).optional(),
  proUsername: z.string().min(3).max(24),
  conUsername: z.string().min(3).max(24),
  startsAt: z.iso.datetime(),
  roundSeconds: z.number().int().min(60).max(3_600).default(300),
});
export type CreateDebate = z.infer<typeof CreateDebateSchema>;

export const SubmitDebateRoundSchema = z.object({
  bodyMd: z.string().min(50).max(10_000),
});
export type SubmitDebateRound = z.infer<typeof SubmitDebateRoundSchema>;

export const VoteDebateSchema = z.object({
  phase: z.enum(["pre", "post"]),
  choice: z.enum(["pro", "con", "undecided"]),
});
export type VoteDebate = z.infer<typeof VoteDebateSchema>;
