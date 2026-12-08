import { z } from "zod";

export const EventKindSchema = z.enum(["online", "in_person", "hybrid"]);
export type EventKind = z.infer<typeof EventKindSchema>;

export const EventSummarySchema = z.object({
  id: z.string(),
  publicId: z.string(),
  title: z.string(),
  kind: EventKindSchema,
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime().nullable(),
  timezone: z.string(),
  city: z.string().nullable(),
  venue: z.string().nullable(),
  capacity: z.number().int().nullable(),
  goingCount: z.number().int(),
  myStatus: z.enum(["going", "maybe", "not_going", "waitlist"]).nullable(),
  organizer: z.object({ username: z.string(), displayName: z.string() }),
  group: z.object({ slug: z.string(), name: z.string() }).nullable(),
  onlineUrl: z.string().nullable(),
});
export type EventSummary = z.infer<typeof EventSummarySchema>;

export const EventDetailSchema = z.object({
  event: EventSummarySchema,
  descriptionHtml: z.string(),
  isGoing: z.boolean(),
  onlineUrlVisible: z.boolean(),
});
export type EventDetail = z.infer<typeof EventDetailSchema>;

export const EventListSchema = z.object({ items: z.array(EventSummarySchema) });
export type EventList = z.infer<typeof EventListSchema>;

export const CreateEventSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(10_000),
  kind: EventKindSchema.default("online"),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime().optional(),
  timezone: z.string().max(60).default("Europe/Istanbul"),
  city: z.string().max(80).optional(),
  venue: z.string().max(200).optional(),
  onlineUrl: z.url().max(500).optional(),
  capacity: z.number().int().min(1).max(10_000).optional(),
  groupId: z.string().optional(),
  rrule: z.string().max(200).optional(),
});
export type CreateEvent = z.infer<typeof CreateEventSchema>;

export const RsvpInputSchema = z.object({
  status: z.enum(["going", "maybe", "not_going"]),
});
export type RsvpInput = z.infer<typeof RsvpInputSchema>;

export const GroupSummarySchema = z.object({
  id: z.string(),
  publicId: z.string(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  category: z.string().nullable(),
  visibility: z.enum(["public", "private", "secret"]),
  joinPolicy: z.enum(["open", "request", "invite"]),
  memberCount: z.number().int(),
  isMember: z.boolean(),
  role: z.enum(["owner", "mod", "member"]).nullable(),
});
export type GroupSummary = z.infer<typeof GroupSummarySchema>;

export const GroupListSchema = z.object({ items: z.array(GroupSummarySchema) });
export type GroupList = z.infer<typeof GroupListSchema>;

export const CreateClubSchema = z.object({
  name: z.string().min(3).max(80),
  slug: z.string().regex(/^[a-z0-9-]{3,60}$/),
  description: z.string().min(10).max(2_000),
  category: z.string().max(40).optional(),
  visibility: z.enum(["public", "private", "secret"]).default("public"),
  joinPolicy: z.enum(["open", "request", "invite"]).default("open"),
});
export type CreateClub = z.infer<typeof CreateClubSchema>;
