import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  CreateDmSchema,
  CreateGroupSchema,
  CreateRoomSchema,
  EditChatMessageSchema,
  SendChatMessageSchema,
  type ChatListResponse,
  type ChatMessageView,
  type ChatMessagesResponse,
  type ConversationSummary,
  type CreateDm,
  type CreateGroup,
  type CreateRoom,
  type EditChatMessage,
  type SendChatMessage,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { ChatService } from "./chat.service.js";

@Controller()
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @RequirePermission("user:read")
  @Get("chat/conversations")
  list(@Req() request: FastifyRequest): Promise<ChatListResponse> {
    return this.chat.list(request.auth!);
  }

  @Public()
  @Get("chat/rooms")
  rooms(): Promise<ChatListResponse> {
    return this.chat.publicRooms();
  }

  @RequirePermission("post:create")
  @Post("chat/dm")
  @HttpCode(200)
  dm(
    @Body(new ZodValidationPipe(CreateDmSchema)) input: CreateDm,
    @Req() request: FastifyRequest,
  ): Promise<ConversationSummary> {
    return this.chat.createDm(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Post("chat/groups")
  @HttpCode(200)
  group(
    @Body(new ZodValidationPipe(CreateGroupSchema)) input: CreateGroup,
    @Req() request: FastifyRequest,
  ): Promise<ConversationSummary> {
    return this.chat.createGroup(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Post("chat/rooms")
  @HttpCode(200)
  room(
    @Body(new ZodValidationPipe(CreateRoomSchema)) input: CreateRoom,
    @Req() request: FastifyRequest,
  ): Promise<ConversationSummary> {
    return this.chat.createRoom(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Post("chat/rooms/:id/join")
  @HttpCode(200)
  join(
    @Param("id") conversationId: string,
    @Req() request: FastifyRequest,
  ): Promise<ConversationSummary> {
    return this.chat.joinRoom(request.auth!, conversationId);
  }

  @RequirePermission("post:create")
  @Delete("chat/conversations/:id/members/me")
  @HttpCode(204)
  async leave(@Param("id") conversationId: string, @Req() request: FastifyRequest): Promise<void> {
    await this.chat.leave(request.auth!, conversationId);
  }

  @RequirePermission("user:read")
  @Get("chat/conversations/:id/messages")
  messages(
    @Param("id") conversationId: string,
    @Req() request: FastifyRequest,
    @Query("before") before?: string,
  ): Promise<ChatMessagesResponse> {
    return this.chat.messages(request.auth!, conversationId, before);
  }

  @RequirePermission("post:create")
  @Post("chat/conversations/:id/messages")
  @HttpCode(200)
  send(
    @Param("id") conversationId: string,
    @Body(new ZodValidationPipe(SendChatMessageSchema)) input: SendChatMessage,
    @Req() request: FastifyRequest,
  ): Promise<ChatMessageView> {
    return this.chat.send(request.auth!, conversationId, input);
  }

  @RequirePermission("post:create")
  @Patch("chat/messages/:id")
  @HttpCode(200)
  edit(
    @Param("id") messageId: string,
    @Body(new ZodValidationPipe(EditChatMessageSchema)) input: EditChatMessage,
    @Req() request: FastifyRequest,
  ): Promise<ChatMessageView> {
    return this.chat.edit(request.auth!, messageId, input.bodyMd);
  }

  @RequirePermission("post:create")
  @Delete("chat/messages/:id")
  @HttpCode(204)
  async remove(@Param("id") messageId: string, @Req() request: FastifyRequest): Promise<void> {
    await this.chat.remove(request.auth!, messageId);
  }

  @RequirePermission("user:update")
  @Post("chat/conversations/:id/read")
  @HttpCode(204)
  async read(@Param("id") conversationId: string, @Req() request: FastifyRequest): Promise<void> {
    await this.chat.read(request.auth!, conversationId);
  }
}
