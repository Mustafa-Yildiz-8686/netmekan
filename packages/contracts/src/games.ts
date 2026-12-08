import { z } from "zod";

export const GameKeySchema = z.enum(["merge", "snake"]);
export type GameKey = z.infer<typeof GameKeySchema>;

export const GameSummarySchema = z.object({
  key: GameKeySchema,
  titleKey: z.string(),
  category: z.enum(["puzzle", "arcade"]),
  descriptionKey: z.string(),
  verifiedScores: z.boolean(),
  playersToday: z.number().int(),
  myBest: z.number().int().nullable(),
  dailyBest: z.number().int().nullable(),
});
export type GameSummary = z.infer<typeof GameSummarySchema>;

export const GameListResponseSchema = z.object({ items: z.array(GameSummarySchema) });
export type GameListResponse = z.infer<typeof GameListResponseSchema>;

export const StartGameSchema = z.object({
  mode: z.enum(["solo", "daily"]).default("solo"),
});
export type StartGame = z.infer<typeof StartGameSchema>;

export const GameSessionViewSchema = z.object({
  id: z.string(),
  gameKey: GameKeySchema,
  mode: z.string(),
  seed: z.string(),
  startedAt: z.iso.datetime(),
});
export type GameSessionView = z.infer<typeof GameSessionViewSchema>;

export const SubmitScoreSchema = z.object({
  score: z.number().int().min(0).max(1_000_000),
  moves: z
    .array(z.enum(["up", "down", "left", "right"]))
    .max(50_000)
    .optional(),
  durationMs: z
    .number()
    .int()
    .min(0)
    .max(24 * 60 * 60 * 1_000),
});
export type SubmitScore = z.infer<typeof SubmitScoreSchema>;

export const ScoreResultSchema = z.object({
  score: z.number().int(),
  verified: z.boolean(),
  best: z.number().int(),
  pointsAwarded: z.number().int(),
  newAchievements: z.array(z.string()),
});
export type ScoreResult = z.infer<typeof ScoreResultSchema>;

export const LeaderboardEntrySchema = z.object({
  rank: z.number().int(),
  username: z.string(),
  displayName: z.string(),
  score: z.number().int(),
  verified: z.boolean(),
  achievedAt: z.iso.datetime(),
});
export type LeaderboardEntry = z.infer<typeof LeaderboardEntrySchema>;

export const LeaderboardResponseSchema = z.object({
  gameKey: GameKeySchema,
  period: z.string(),
  items: z.array(LeaderboardEntrySchema),
});
export type LeaderboardResponse = z.infer<typeof LeaderboardResponseSchema>;

export const PointsBalanceSchema = z.object({
  balance: z.number().int(),
  recent: z.array(
    z.object({
      id: z.string(),
      delta: z.number().int(),
      reason: z.string(),
      createdAt: z.iso.datetime(),
    }),
  ),
});
export type PointsBalance = z.infer<typeof PointsBalanceSchema>;

export const AchievementViewSchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string(),
  grantedAt: z.iso.datetime(),
});
export type AchievementView = z.infer<typeof AchievementViewSchema>;
