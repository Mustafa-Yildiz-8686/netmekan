import { z } from "zod";

export const ListingSummarySchema = z.object({
  id: z.string(),
  publicId: z.string(),
  title: z.string(),
  kind: z.enum(["sell", "wanted", "trade", "free", "service"]),
  priceMinor: z.number().int().nullable(),
  condition: z.enum(["new", "like_new", "good", "fair", "parts"]),
  city: z.string().nullable(),
  category: z.object({ slug: z.string(), name: z.string() }),
  seller: z.object({ username: z.string(), displayName: z.string() }),
  imageUrl: z.string().nullable(),
  status: z.enum(["pending", "active", "reserved", "sold", "rejected", "expired"]),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  isFavorite: z.boolean(),
});
export type ListingSummary = z.infer<typeof ListingSummarySchema>;

export const ListingListSchema = z.object({ items: z.array(ListingSummarySchema) });
export type ListingList = z.infer<typeof ListingListSchema>;

export const ListingDetailSchema = z.object({
  listing: ListingSummarySchema,
  descriptionHtml: z.string(),
  canContact: z.boolean(),
});
export type ListingDetail = z.infer<typeof ListingDetailSchema>;

export const CreateListingSchema = z.object({
  title: z.string().min(5).max(120),
  description: z.string().min(20).max(5_000),
  categorySlug: z.string().min(1).max(60),
  kind: z.enum(["sell", "wanted", "trade", "free", "service"]).default("sell"),
  priceMinor: z.number().int().min(0).max(100_000_000).optional(),
  condition: z.enum(["new", "like_new", "good", "fair", "parts"]).default("good"),
  city: z.string().max(80).optional(),
  imageUrl: z.url().max(500).optional(),
});
export type CreateListing = z.infer<typeof CreateListingSchema>;

export const ShopItemSchema = z.object({
  key: z.string(),
  nameTr: z.string(),
  nameEn: z.string(),
  price: z.number().int(),
  kind: z.enum(["badge", "theme", "frame", "highlight", "points"]),
});
export type ShopItem = z.infer<typeof ShopItemSchema>;

export const BuyItemSchema = z.object({
  idempotencyKey: z.string().min(8).max(100),
});
export type BuyItem = z.infer<typeof BuyItemSchema>;

export const CheckoutSchema = z.object({
  productKey: z.enum(["supporter_month", "supporter_lifetime", "np_100"]),
  idempotencyKey: z.string().min(8).max(100),
});
export type Checkout = z.infer<typeof CheckoutSchema>;

export const OrderViewSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  productKey: z.string(),
  amountMinor: z.number().int(),
  currency: z.string(),
  status: z.enum(["pending", "paid", "failed", "refunded"]),
  paidAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type OrderView = z.infer<typeof OrderViewSchema>;

export const ListingStatusInputSchema = z.object({
  status: z.enum(["active", "reserved", "sold"]),
});
export type ListingStatusInput = z.infer<typeof ListingStatusInputSchema>;
