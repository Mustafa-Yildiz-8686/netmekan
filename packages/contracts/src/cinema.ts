import { z } from "zod";

export const CinemaTitleSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  slug: z.string(),
  title: z.string(),
  originalTitle: z.string(),
  year: z.number().int().nullable(),
  overview: z.string(),
  posterUrl: z.string().nullable(),
  genres: z.array(z.string()),
  sourceCount: z.number().int(),
});
export type CinemaTitle = z.infer<typeof CinemaTitleSchema>;

export const CinemaListSchema = z.object({ items: z.array(CinemaTitleSchema) });
export type CinemaList = z.infer<typeof CinemaListSchema>;

export const VideoSourceViewSchema = z.object({
  id: z.string(),
  provider: z.enum(["youtube", "archive_org", "hls"]),
  kind: z.enum(["trailer", "full", "clip"]),
  licence: z.string().nullable(),
  embedUrl: z.string(),
});
export type VideoSourceView = z.infer<typeof VideoSourceViewSchema>;

export const CinemaTitleDetailSchema = z.object({
  title: CinemaTitleSchema,
  sources: z.array(VideoSourceViewSchema),
  parties: z.array(z.object({ publicId: z.string(), host: z.string(), status: z.string() })),
});
export type CinemaTitleDetail = z.infer<typeof CinemaTitleDetailSchema>;

export const PartyStateSchema = z.object({
  playing: z.boolean(),
  position: z.number(),
  rate: z.number(),
  updatedAt: z.iso.datetime(),
});
export type PartyState = z.infer<typeof PartyStateSchema>;

export const PartyViewSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  title: z.object({ slug: z.string(), title: z.string() }),
  source: VideoSourceViewSchema,
  host: z.object({ username: z.string(), displayName: z.string() }),
  status: z.enum(["scheduled", "live", "ended"]),
  isPublic: z.boolean(),
  state: PartyStateSchema,
  members: z.number().int(),
  isHost: z.boolean(),
  serverTime: z.iso.datetime(),
});
export type PartyView = z.infer<typeof PartyViewSchema>;

export const CreatePartySchema = z.object({
  titleId: z.string(),
  sourceId: z.string(),
  isPublic: z.boolean().default(true),
});
export type CreateParty = z.infer<typeof CreatePartySchema>;

export const PartyControlSchema = z.object({
  action: z.enum(["play", "pause", "seek", "rate", "end"]),
  position: z
    .number()
    .min(0)
    .max(24 * 60 * 60)
    .optional(),
  rate: z.number().min(0.5).max(2).optional(),
});
export type PartyControl = z.infer<typeof PartyControlSchema>;
