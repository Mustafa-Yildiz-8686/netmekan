import { z } from "zod";

export const AiCredentialInputSchema = z.object({
  provider: z.enum(["anthropic", "openai_compatible"]),
  label: z.string().min(2).max(60),
  key: z.string().min(10).max(500),
  baseUrl: z.url().max(300).optional(),
  modelName: z.string().min(2).max(100),
  monthlyTokenBudget: z.number().int().min(1_000).max(1_000_000).default(100_000),
});
export type AiCredentialInput = z.infer<typeof AiCredentialInputSchema>;

export const AiCredentialViewSchema = z.object({
  id: z.string(),
  provider: z.enum(["anthropic", "openai_compatible"]),
  label: z.string(),
  modelName: z.string(),
  tokensUsed: z.number().int(),
  monthlyTokenBudget: z.number().int(),
  lastUsedAt: z.iso.datetime().nullable(),
});
export type AiCredentialView = z.infer<typeof AiCredentialViewSchema>;

export const BotInputSchema = z.object({
  handle: z.string().regex(/^[a-z0-9_]{3,24}$/),
  displayName: z.string().min(2).max(40),
  persona: z.string().min(10).max(2_000),
  credentialId: z.string().optional(),
});
export type BotInput = z.infer<typeof BotInputSchema>;

export const BotViewSchema = z.object({
  id: z.string(),
  handle: z.string(),
  displayName: z.string(),
  persona: z.string(),
  credentialId: z.string().nullable(),
});
export type BotView = z.infer<typeof BotViewSchema>;

export const AskBotSchema = z.object({
  prompt: z.string().min(2).max(2_000),
});
export type AskBot = z.infer<typeof AskBotSchema>;

export const BotReplySchema = z.object({
  text: z.string(),
  tokensUsed: z.number().int(),
  remaining: z.number().int(),
});
export type BotReply = z.infer<typeof BotReplySchema>;
