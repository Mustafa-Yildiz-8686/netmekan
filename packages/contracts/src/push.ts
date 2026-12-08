import { z } from "zod";

export const PushSubscriptionInputSchema = z.object({
  endpoint: z.url().max(1000),
  p256dh: z.string().min(10).max(300),
  auth: z.string().min(5).max(200),
});
export type PushSubscriptionInput = z.infer<typeof PushSubscriptionInputSchema>;

export const PushKeySchema = z.object({
  publicKey: z.string().nullable(),
  enabled: z.boolean(),
});
export type PushKey = z.infer<typeof PushKeySchema>;
