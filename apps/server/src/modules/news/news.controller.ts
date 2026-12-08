import {
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  CreateNewsSourceSchema,
  NewsQuerySchema,
  type CreateNewsSource,
  type NewsItemView,
  type NewsListResponse,
  type NewsQuery,
  type NewsSourceView,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { NewsService } from "./news.service.js";

@Controller()
export class NewsController {
  constructor(private readonly news: NewsService) {}

  @Public()
  @Get("news")
  list(@Query(new ZodValidationPipe(NewsQuerySchema)) query: NewsQuery): Promise<NewsListResponse> {
    return this.news.list(query);
  }

  @Public()
  @Get("news/:publicId")
  async get(@Param("publicId") publicId: string): Promise<NewsItemView> {
    const item = await this.news.get(publicId);
    if (!item) throw new NotFoundException({ code: "news.not_found" });
    return item;
  }

  @RequirePermission("admin:access")
  @Get("admin/news/sources")
  sources(): Promise<NewsSourceView[]> {
    return this.news.sources();
  }

  @RequirePermission("admin:access")
  @Post("admin/news/sources")
  @HttpCode(200)
  createSource(
    @Body(new ZodValidationPipe(CreateNewsSourceSchema)) input: CreateNewsSource,
    @Req() _request: FastifyRequest,
  ): Promise<NewsSourceView> {
    return this.news.createSource(input);
  }

  @RequirePermission("admin:access")
  @Post("admin/news/sources/:id/fetch")
  @HttpCode(200)
  async fetch(@Param("id") id: string): Promise<{ inserted: number }> {
    return { inserted: await this.news.refreshSource(id) };
  }
}
