import { z } from "zod";

export const ConversationKindSchema = z.enum(["dm", "group", "room"]);
export type ConversationKind = z.infer<typeof ConversationKindSchema>;

export const ChatUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string(),
  avatarUrl: z.string().nullable(),
  trustLevel: z.number().int(),
});

export type ChatUser = z.infer<typeof ChatUserSchema>;

export const ChatMessageViewSchema = z.object({
  id: z.string(),
  publicId: z.string(),
  conversationId: z.string(),
  author: ChatUserSchema,
  bodyMd: z.string(),
  bodyHtml: z.string(),
  replyToId: z.string().nullable(),
  createdAt: z.iso.datetime(),
  editedAt: z.iso.datetime().nullable(),
  deleted: z.boolean(),
});
export type ChatMessageView = z.infer<typeof ChatMessageViewSchema>;

export const ConversationSummarySchema = z.object({
  id: z.string(),
  kind: ConversationKindSchema,
  title: z.string(),
  slug: z.string().nullable(),
  topic: z.string().nullable(),
  category: z.string().nullable(),
  isPublic: z.boolean(),
  lastMessageAt: z.iso.datetime().nullable(),
  unreadCount: z.number().int().nonnegative(),
  lastMessage: z.string().nullable(),
  members: z.array(ChatUserSchema),
});
export type ConversationSummary = z.infer<typeof ConversationSummarySchema>;

export const ChatListResponseSchema = z.object({ items: z.array(ConversationSummarySchema) });
export type ChatListResponse = z.infer<typeof ChatListResponseSchema>;

export const ChatMessagesResponseSchema = z.object({
  conversation: ConversationSummarySchema,
  items: z.array(ChatMessageViewSchema),
  nextBefore: z.string().nullable(),
});
export type ChatMessagesResponse = z.infer<typeof ChatMessagesResponseSchema>;

export const CreateDmSchema = z.object({ userId: z.string() });
export type CreateDm = z.infer<typeof CreateDmSchema>;

export const CreateGroupSchema = z.object({
  title: z.string().min(2).max(80).trim(),
  memberIds: z.array(z.string()).min(1).max(19),
});
export type CreateGroup = z.infer<typeof CreateGroupSchema>;

export const CreateRoomSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,40}$/),
  title: z.string().min(2).max(80).trim(),
  topic: z.string().max(200).optional(),
  category: z.string().max(40).optional(),
});
export type CreateRoom = z.infer<typeof CreateRoomSchema>;

export const SendChatMessageSchema = z.object({
  bodyMd: z.string().min(1).max(10_000),
  clientMsgId: z.string().min(8).max(64),
  replyToId: z.string().optional(),
});
export type SendChatMessage = z.infer<typeof SendChatMessageSchema>;

export const EditChatMessageSchema = z.object({
  bodyMd: z.string().min(1).max(10_000),
});
export type EditChatMessage = z.infer<typeof EditChatMessageSchema>;
