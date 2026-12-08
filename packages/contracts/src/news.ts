import { z } from "zod";

export const NewsItemViewSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  title: z.string(),
  summary: z.string().nullable(),
  url: z.string(),
  imageUrl: z.string().nullable(),
  author: z.string().nullable(),
  source: z.object({ name: z.string(), siteUrl: z.string().nullable() }),
  publishedAt: z.iso.datetime(),
  lang: z.string(),
  category: z.string().nullable(),
});
export type NewsItemView = z.infer<typeof NewsItemViewSchema>;

export const NewsListResponseSchema = z.object({
  items: z.array(NewsItemViewSchema),
  nextCursor: z.string().nullable(),
});
export type NewsListResponse = z.infer<typeof NewsListResponseSchema>;

export const NewsQuerySchema = z.object({
  cursor: z.string().max(64).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  category: z.string().max(40).optional(),
});
export type NewsQuery = z.infer<typeof NewsQuerySchema>;

export const NewsSourceViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  siteUrl: z.string().nullable(),
  category: z.string().nullable(),
  lang: z.string(),
  isActive: z.boolean(),
  lastFetchedAt: z.iso.datetime().nullable(),
  errorCount: z.number().int(),
  lastError: z.string().nullable(),
});
export type NewsSourceView = z.infer<typeof NewsSourceViewSchema>;

export const CreateNewsSourceSchema = z.object({
  name: z.string().min(2).max(120),
  url: z.url().max(1000),
  siteUrl: z.url().max(1000).optional(),
  category: z.string().max(40).optional(),
  lang: z.enum(["tr", "en"]).default("tr"),
});
export type CreateNewsSource = z.infer<typeof CreateNewsSourceSchema>;

export const NewsletterSubscribeSchema = z.object({
  email: z.email().max(254).toLowerCase().trim(),
  locale: z.enum(["tr", "en"]).default("tr"),
  turnstileToken: z.string().min(1).max(4096),
  /** Honeypot: must be empty. */
  website: z.string().max(0).optional(),
  /** Client timestamp; forms completed unrealistically fast are rejected. */
  startedAt: z.number().int().positive(),
});
export type NewsletterSubscribe = z.infer<typeof NewsletterSubscribeSchema>;

export const NewsletterConfirmSchema = z.object({
  token: z.string().min(20).max(200),
});
export type NewsletterConfirm = z.infer<typeof NewsletterConfirmSchema>;

export const NewsletterSubscriberViewSchema = z.object({
  id: z.string(),
  email: z.string(),
  locale: z.string(),
  confirmedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type NewsletterSubscriberView = z.infer<typeof NewsletterSubscriberViewSchema>;
