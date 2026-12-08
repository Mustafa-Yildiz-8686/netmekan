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
  CreateSozlukEntrySchema,
  CreateSozlukTopicSchema,
  SozlukListQuerySchema,
  SozlukTopicQuerySchema,
  UpdateSozlukEntrySchema,
  type CreateSozlukEntry,
  type CreateSozlukTopic,
  type KnowledgePanel,
  type KnowledgeSummary,
  type SozlukAutocompleteResponse,
  type SozlukEntryView,
  type SozlukListQuery,
  type SozlukListResponse,
  type SozlukTopicDetail,
  type SozlukTopicQuery,
  type UpdateSozlukEntry,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { KnowledgeService } from "./knowledge.service.js";
import { SozlukService } from "./sozluk.service.js";

@Controller()
export class SozlukController {
  constructor(
    private readonly sozluk: SozlukService,
    private readonly knowledge: KnowledgeService,
  ) {}

  @Public()
  @Get("sozluk/topics")
  list(
    @Query(new ZodValidationPipe(SozlukListQuerySchema)) query: SozlukListQuery,
    @Req() request: FastifyRequest,
  ): Promise<SozlukListResponse> {
    return this.sozluk.list(request.auth ?? null, query.list, query.limit);
  }

  @Public()
  @Get("sozluk/topics/:slug")
  detail(
    @Param("slug") slug: string,
    @Query(new ZodValidationPipe(SozlukTopicQuerySchema)) query: SozlukTopicQuery,
    @Req() request: FastifyRequest,
  ): Promise<SozlukTopicDetail> {
    return this.sozluk.detail(request.auth ?? null, slug, query.page, query.sort);
  }

  @RequirePermission("post:create")
  @Post("sozluk/topics")
  @HttpCode(200)
  createTopic(
    @Body(new ZodValidationPipe(CreateSozlukTopicSchema)) input: CreateSozlukTopic,
    @Req() request: FastifyRequest,
  ): Promise<SozlukTopicDetail> {
    return this.sozluk.createTopic(request.auth!, input);
  }

  @RequirePermission("post:create")
  @Post("sozluk/topics/:slug/entries")
  @HttpCode(200)
  addEntry(
    @Param("slug") slug: string,
    @Body(new ZodValidationPipe(CreateSozlukEntrySchema)) input: CreateSozlukEntry,
    @Req() request: FastifyRequest,
  ): Promise<SozlukEntryView> {
    return this.sozluk.addEntryBySlug(request.auth!, slug, input);
  }

  @RequirePermission("post:create")
  @Patch("sozluk/entries/:id")
  @HttpCode(200)
  updateEntry(
    @Param("id") entryId: string,
    @Body(new ZodValidationPipe(UpdateSozlukEntrySchema)) input: UpdateSozlukEntry,
    @Req() request: FastifyRequest,
  ): Promise<SozlukEntryView> {
    return this.sozluk.updateEntry(request.auth!, entryId, input.bodyMd);
  }

  @RequirePermission("post:create")
  @Delete("sozluk/entries/:id")
  @HttpCode(204)
  async removeEntry(@Param("id") entryId: string, @Req() request: FastifyRequest): Promise<void> {
    await this.sozluk.removeEntry(request.auth!, entryId);
  }

  @RequirePermission("post:create")
  @Post("sozluk/entries/:id/approve")
  @HttpCode(204)
  async approve(@Param("id") entryId: string, @Req() request: FastifyRequest): Promise<void> {
    await this.sozluk.approveEntry(request.auth!, entryId);
  }

  @RequirePermission("post:create")
  @Post("sozluk/entries/:id/favorite")
  @HttpCode(200)
  favorite(
    @Param("id") entryId: string,
    @Req() request: FastifyRequest,
  ): Promise<{ favorited: boolean; count: number }> {
    return this.sozluk.toggleFavorite(request.auth!, entryId);
  }

  @RequirePermission("post:create")
  @Post("sozluk/topics/:id/follow")
  @HttpCode(200)
  follow(
    @Param("id") topicId: string,
    @Req() request: FastifyRequest,
  ): Promise<{ following: boolean }> {
    return this.sozluk.toggleFollow(request.auth!, topicId);
  }

  @Public()
  @Get("sozluk/autocomplete")
  async autocomplete(@Query("q") query: string): Promise<SozlukAutocompleteResponse> {
    return { items: await this.sozluk.autocomplete(query ?? "") };
  }

  @Public()
  @Get("knowledge/wikipedia")
  async wikipedia(
    @Query("term") term: string,
    @Query("lang") lang: string,
  ): Promise<{ item: KnowledgeSummary | null }> {
    return { item: await this.knowledge.wikipedia(term ?? "", lang ?? "tr") };
  }

  @Public()
  @Get("knowledge/panel")
  async panel(
    @Query("topicId") topicId: string,
    @Query("title") title: string,
  ): Promise<KnowledgePanel> {
    return this.knowledge.panel(topicId ?? "", title ?? "");
  }
}
