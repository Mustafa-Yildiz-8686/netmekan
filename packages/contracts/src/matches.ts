import { z } from "zod";

export const MatchGameSchema = z.enum(["xox", "connect4"]);
export type MatchGame = z.infer<typeof MatchGameSchema>;

export const MatchPlayerSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
});

export const MatchStateViewSchema = z.object({
  cells: z.array(z.number().int().min(0).max(2)),
  turn: z.number().int().min(1).max(2),
  winner: z.number().int().min(1).max(2).nullable(),
  draw: z.boolean(),
  lastMove: z.number().int().nullable(),
});
export type MatchStateView = z.infer<typeof MatchStateViewSchema>;

export const MatchViewSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  gameKey: MatchGameSchema,
  status: z.enum(["waiting", "live", "finished"]),
  playerOne: MatchPlayerSchema,
  playerTwo: MatchPlayerSchema.nullable(),
  state: MatchStateViewSchema,
  moveCount: z.number().int(),
  winnerId: z.string().nullable(),
  isDraw: z.boolean(),
  mySide: z.number().int().min(1).max(2).nullable(),
  createdAt: z.iso.datetime(),
  startedAt: z.iso.datetime().nullable(),
  endedAt: z.iso.datetime().nullable(),
});
export type MatchView = z.infer<typeof MatchViewSchema>;

export const MatchListSchema = z.object({ items: z.array(MatchViewSchema) });
export type MatchList = z.infer<typeof MatchListSchema>;

export const CreateMatchSchema = z.object({
  gameKey: MatchGameSchema,
});
export type CreateMatch = z.infer<typeof CreateMatchSchema>;

export const MatchMoveSchema = z.object({
  cell: z.number().int().min(0).max(41),
});
export type MatchMove = z.infer<typeof MatchMoveSchema>;
