import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  CreatePartySchema,
  PartyControlSchema,
  type CinemaList,
  type CinemaTitleDetail,
  type CreateParty,
  type PartyControl,
  type PartyView,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { CinemaService } from "./cinema.service.js";

@Controller()
export class CinemaController {
  constructor(private readonly cinema: CinemaService) {}

  @Public()
  @Get("cinema/titles")
  list(@Query("q") q = ""): Promise<CinemaList> {
    return this.cinema.list(q);
  }

  @Public()
  @Get("cinema/titles/:slug")
  detail(@Param("slug") slug: string): Promise<CinemaTitleDetail> {
    return this.cinema.detail(slug);
  }

  @RequirePermission("post:create")
  @Post("cinema/parties")
  @HttpCode(200)
  create(
    @Body(new ZodValidationPipe(CreatePartySchema)) input: CreateParty,
    @Req() request: FastifyRequest,
  ): Promise<PartyView> {
    return this.cinema.createParty(request.auth!, input);
  }

  @Public()
  @Get("cinema/parties/:publicId")
  party(@Param("publicId") publicId: string, @Req() request: FastifyRequest): Promise<PartyView> {
    return this.cinema.party(request.auth ?? null, publicId);
  }

  @RequirePermission("user:read")
  @Post("cinema/parties/:publicId/join")
  @HttpCode(200)
  join(@Param("publicId") publicId: string, @Req() request: FastifyRequest): Promise<PartyView> {
    return this.cinema.join(request.auth!, publicId);
  }

  @RequirePermission("user:read")
  @Post("cinema/parties/:publicId/control")
  @HttpCode(200)
  control(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(PartyControlSchema)) input: PartyControl,
    @Req() request: FastifyRequest,
  ): Promise<PartyView> {
    return this.cinema.control(request.auth!, publicId, input);
  }
}
