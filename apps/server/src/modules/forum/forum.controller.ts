import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  BookmarkRequestSchema,
  CreatePostRequestSchema,
  CreateThreadRequestSchema,
  ForumModerationRequestSchema,
  PreviewRequestSchema,
  ReactionRequestSchema,
  ReadStateRequestSchema,
  SearchQuerySchema,
  SubscriptionRequestSchema,
  UpdateContentRequestSchema,
  VoteRequestSchema,
  type BookmarkRequest,
  type CreatePostRequest,
  type CreateThreadRequest,
  type ForumIndexResponse,
  type ForumModerationRequest,
  type PreviewRequest,
  type ReactionRequest,
  type ReadStateRequest,
  type SearchQuery,
  type SearchResponse,
  type SubscriptionRequest,
  type ThreadDetailResponse,
  type ThreadListResponse,
  type ThreadSummary,
  type UpdateContentRequest,
  type VoteRequest,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { ForumService } from "./forum.service.js";

function localeOf(request: FastifyRequest, queryLocale?: string): string {
  if (queryLocale === "en" || queryLocale === "tr") return queryLocale;
  const header = request.headers["accept-language"] ?? "";
  return header.startsWith("en") ? "en" : "tr";
}

@Controller()
export class ForumController {
  constructor(private readonly forum: ForumService) {}

  @Public()
  @Get("forum/categories")
  index(
    @Req() request: FastifyRequest,
    @Query("locale") locale?: string,
  ): Promise<ForumIndexResponse> {
    return this.forum.index(localeOf(request, locale));
  }

  @Public()
  @Get("forum/latest")
  latest(
    @Req() request: FastifyRequest,
    @Query("limit") limit?: string,
    @Query("locale") locale?: string,
  ): Promise<{ items: ThreadSummary[] }> {
    return this.forum.latest(localeOf(request, locale), Number.parseInt(limit ?? "10", 10) || 10);
  }

  @Public()
  @Get("forum/boards/:slug")
  board(
    @Param("slug") slug: string,
    @Req() request: FastifyRequest,
    @Query("page") page?: string,
    @Query("sort") sort?: string,
    @Query("locale") locale?: string,
  ): Promise<ThreadListResponse> {
    return this.forum.boardThreads(
      slug,
      Number.parseInt(page ?? "1", 10) || 1,
      localeOf(request, locale),
      sort === "newest" || sort === "top" ? sort : "latest",
    );
  }

  @Public()
  @Get("forum/threads/:publicId")
  thread(
    @Param("publicId") publicId: string,
    @Req() request: FastifyRequest,
    @Query("page") page?: string,
    @Query("locale") locale?: string,
  ): Promise<ThreadDetailResponse> {
    return this.forum.thread(
      publicId,
      Number.parseInt(page ?? "1", 10) || 1,
      localeOf(request, locale),
      request.auth,
    );
  }

  @RequirePermission("post:create")
  @Post("forum/preview")
  @HttpCode(200)
  preview(
    @Body(new ZodValidationPipe(PreviewRequestSchema)) input: PreviewRequest,
  ): Promise<{ html: string }> {
    return this.forum.preview(input.bodyMd);
  }

  @Public()
  @Get("forum/posts/:id/revisions")
  revisions(
    @Param("id") postId: string,
  ): Promise<{ revisions: Array<{ id: string; bodyHtml: string; editedAt: string }> }> {
    return this.forum.revisions(postId);
  }

  @RequirePermission("post:create")
  @Post("forum/threads")
  @HttpCode(200)
  createThread(
    @Body(new ZodValidationPipe(CreateThreadRequestSchema)) input: CreateThreadRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ publicId: string; slug: string; held: boolean }> {
    return this.forum.createThread(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Post("forum/threads/:publicId/posts")
  @HttpCode(200)
  createPost(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(CreatePostRequestSchema)) input: CreatePostRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ publicId: string; postNumber: number; held: boolean }> {
    return this.forum.createPost(request.auth!, publicId, input);
  }

  @RequirePermission("post:create")
  @Patch("forum/posts/:id")
  @HttpCode(200)
  updatePost(
    @Param("id") postId: string,
    @Body(new ZodValidationPipe(UpdateContentRequestSchema)) input: UpdateContentRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ edited: true }> {
    return this.forum.updatePost(request.auth!, postId, input.bodyMd);
  }

  @RequirePermission("post:create")
  @Delete("forum/posts/:id")
  @HttpCode(204)
  async deletePost(@Param("id") postId: string, @Req() request: FastifyRequest): Promise<void> {
    await this.forum.deletePost(request.auth!, postId);
  }

  @RequirePermission("post:create")
  @Post("reactions")
  @HttpCode(200)
  react(
    @Body(new ZodValidationPipe(ReactionRequestSchema)) input: ReactionRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ reacted: boolean; count: number }> {
    return this.forum.react(request.auth!, input.targetType, input.targetId, input.kind);
  }

  @RequirePermission("post:create")
  @Delete("reactions")
  @HttpCode(200)
  unreact(
    @Body(new ZodValidationPipe(ReactionRequestSchema)) input: ReactionRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ reacted: false; count: number }> {
    return this.forum.unreact(request.auth!, input.targetType, input.targetId);
  }

  @RequirePermission("post:create")
  @Post("bookmarks")
  @HttpCode(200)
  bookmark(
    @Body(new ZodValidationPipe(BookmarkRequestSchema)) input: BookmarkRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ bookmarked: true }> {
    return this.forum.bookmark(request.auth!, input.targetType, input.targetId);
  }

  @RequirePermission("post:create")
  @Delete("bookmarks")
  @HttpCode(200)
  unbookmark(
    @Body(new ZodValidationPipe(BookmarkRequestSchema)) input: BookmarkRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ bookmarked: false }> {
    return this.forum.unbookmark(request.auth!, input.targetType, input.targetId);
  }

  @RequirePermission("post:create")
  @Put("forum/threads/:publicId/subscription")
  @HttpCode(200)
  subscribe(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(SubscriptionRequestSchema)) input: SubscriptionRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ level: SubscriptionRequest["level"] }> {
    return this.forum.subscribe(request.auth!, publicId, input.level);
  }

  @RequirePermission("post:create")
  @Post("forum/threads/:publicId/read")
  @HttpCode(200)
  read(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(ReadStateRequestSchema)) input: ReadStateRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ ok: true }> {
    return this.forum.read(request.auth!, publicId, input);
  }

  @RequirePermission("post:create")
  @Post("polls/:id/vote")
  @HttpCode(200)
  vote(
    @Param("id") pollId: string,
    @Body(new ZodValidationPipe(VoteRequestSchema)) input: VoteRequest,
    @Req() request: FastifyRequest,
  ) {
    return this.forum.vote(request.auth!, pollId, input.optionIds);
  }

  @RequirePermission("post:moderate")
  @Post("forum/threads/:publicId/moderation")
  @HttpCode(200)
  moderate(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(ForumModerationRequestSchema)) input: ForumModerationRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ ok: true }> {
    return this.forum.moderate(request.auth!, publicId, input);
  }

  @Public()
  @Get("search")
  search(
    @Query(new ZodValidationPipe(SearchQuerySchema)) query: SearchQuery,
  ): Promise<SearchResponse> {
    return this.forum.search(query);
  }
}
