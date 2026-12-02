import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  CreateReportRequestSchema,
  CreateSanctionSchema,
  CreateWordFilterSchema,
  HeldActionSchema,
  LegalRequestActionSchema,
  LegalRequestCreateSchema,
  ReportActionSchema,
  type CreateReportRequest,
  type CreateSanction,
  type CreateWordFilter,
  type HeldAction,
  type LegalRequestAction,
  type LegalRequestCreate,
  type ReportAction,
  type ReportQueueResponse,
  type SanctionView,
  type WordFilter,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { ModerationService } from "./moderation.service.js";

@Controller()
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @RequirePermission("user:update")
  @Post("reports")
  @HttpCode(200)
  report(
    @Body(new ZodValidationPipe(CreateReportRequestSchema)) input: CreateReportRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ id: string }> {
    return this.moderation.report(request.auth!, input);
  }

  @RequirePermission("post:moderate")
  @Get("moderation/reports")
  reports(
    @Req() request: FastifyRequest,
    @Query("status") status?: string,
  ): Promise<ReportQueueResponse> {
    return this.moderation.reportQueue(request.auth!, status);
  }

  @RequirePermission("post:moderate")
  @Post("moderation/reports/:id")
  @HttpCode(200)
  act(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(ReportActionSchema)) input: ReportAction,
    @Req() request: FastifyRequest,
  ): Promise<{ ok: true }> {
    return this.moderation.actOnReport(request.auth!, id, input);
  }

  @RequirePermission("post:moderate")
  @Get("moderation/held")
  held(@Req() request: FastifyRequest) {
    return this.moderation.heldQueue(request.auth!);
  }

  @RequirePermission("post:moderate")
  @Post("moderation/held/:kind/:id")
  @HttpCode(200)
  actHeld(
    @Param("kind") kind: "thread" | "post",
    @Param("id") id: string,
    @Body(new ZodValidationPipe(HeldActionSchema)) input: HeldAction,
    @Req() request: FastifyRequest,
  ): Promise<{ ok: true }> {
    return this.moderation.actOnHeld(request.auth!, kind, id, input);
  }

  @RequirePermission("post:moderate")
  @Get("moderation/filters")
  filters(@Req() request: FastifyRequest): Promise<WordFilter[]> {
    return this.moderation.filters(request.auth!);
  }

  @RequirePermission("post:moderate")
  @Post("moderation/filters")
  @HttpCode(200)
  createFilter(
    @Body(new ZodValidationPipe(CreateWordFilterSchema)) input: CreateWordFilter,
    @Req() request: FastifyRequest,
  ): Promise<WordFilter> {
    return this.moderation.createFilter(request.auth!, input);
  }

  @RequirePermission("post:moderate")
  @Delete("moderation/filters/:id")
  @HttpCode(204)
  async deleteFilter(@Param("id") id: string, @Req() request: FastifyRequest): Promise<void> {
    await this.moderation.deleteFilter(request.auth!, id);
  }

  @RequirePermission("user:ban")
  @Post("moderation/sanctions")
  @HttpCode(200)
  createSanction(
    @Body(new ZodValidationPipe(CreateSanctionSchema)) input: CreateSanction,
    @Req() request: FastifyRequest,
  ): Promise<SanctionView> {
    return this.moderation.createSanction(request.auth!, input);
  }

  @RequirePermission("user:ban")
  @Delete("moderation/sanctions/:id")
  @HttpCode(200)
  revokeSanction(@Param("id") id: string, @Req() request: FastifyRequest): Promise<{ ok: true }> {
    return this.moderation.revokeSanction(request.auth!, id);
  }

  @RequirePermission("user:read")
  @Get("users/:id/sanctions")
  sanctions(@Param("id") userId: string, @Req() request: FastifyRequest): Promise<SanctionView[]> {
    return this.moderation.sanctionsFor(request.auth!, userId);
  }

  @Public()
  @Post("legal/5651")
  @HttpCode(200)
  legalRequest(
    @Body(new ZodValidationPipe(LegalRequestCreateSchema)) input: LegalRequestCreate,
    @Req() request: FastifyRequest,
  ): Promise<{ id: string }> {
    return this.moderation.createLegalRequest(input, request.ip);
  }

  @RequirePermission("post:moderate")
  @Get("moderation/legal")
  legal(@Req() request: FastifyRequest) {
    return this.moderation.legalRequests(request.auth!);
  }

  @RequirePermission("post:moderate")
  @Post("moderation/legal/:id")
  @HttpCode(200)
  actLegal(
    @Param("id") id: string,
    @Body(new ZodValidationPipe(LegalRequestActionSchema)) input: LegalRequestAction,
    @Req() request: FastifyRequest,
  ): Promise<{ ok: true }> {
    return this.moderation.actOnLegal(request.auth!, id, input);
  }
}
