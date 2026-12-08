import { Body, Controller, Get, Header, HttpCode, Param, Post, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import {
  CreateEventSchema,
  CreateClubSchema,
  RsvpInputSchema,
  type CreateEvent,
  type CreateClub,
  type EventDetail,
  type EventList,
  type EventSummary,
  type GroupList,
  type GroupSummary,
  type RsvpInput,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { EventsService } from "./events.service.js";

@Controller()
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Public()
  @Get("events")
  list(@Req() request: FastifyRequest): Promise<EventList> {
    return this.events.list(request.auth ?? null);
  }

  @Public()
  @Get("events/:publicId")
  detail(
    @Param("publicId") publicId: string,
    @Req() request: FastifyRequest,
  ): Promise<EventDetail> {
    return this.events.detail(request.auth ?? null, publicId);
  }

  @RequirePermission("post:create")
  @Post("events")
  @HttpCode(200)
  create(
    @Body(new ZodValidationPipe(CreateEventSchema)) input: CreateEvent,
    @Req() request: FastifyRequest,
  ): Promise<EventSummary> {
    return this.events.create(request.auth!, input);
  }

  @RequirePermission("user:read")
  @Post("events/:publicId/rsvp")
  @HttpCode(200)
  rsvp(
    @Param("publicId") publicId: string,
    @Body(new ZodValidationPipe(RsvpInputSchema)) input: RsvpInput,
    @Req() request: FastifyRequest,
  ): Promise<EventSummary> {
    return this.events.rsvp(request.auth!, publicId, input);
  }

  @Public()
  @Get("events/:publicId/ics")
  @Header("content-type", "text/calendar; charset=utf-8")
  async ics(@Param("publicId") publicId: string): Promise<string> {
    const detail = await this.events.detail(null, publicId);
    return this.events.ics({
      publicId: detail.event.publicId,
      title: detail.event.title,
      startsAt: new Date(detail.event.startsAt),
      endsAt: detail.event.endsAt ? new Date(detail.event.endsAt) : null,
      description: detail.descriptionHtml,
    });
  }

  @Public()
  @Get("groups")
  groups(@Req() request: FastifyRequest): Promise<GroupList> {
    return this.events.listGroups(request.auth ?? null);
  }

  @Public()
  @Get("groups/:slug")
  group(@Param("slug") slug: string, @Req() request: FastifyRequest): Promise<GroupSummary> {
    return this.events.groupDetail(request.auth ?? null, slug);
  }

  @RequirePermission("post:create")
  @Post("groups")
  @HttpCode(200)
  createGroup(
    @Body(new ZodValidationPipe(CreateClubSchema)) input: CreateClub,
    @Req() request: FastifyRequest,
  ): Promise<GroupSummary> {
    return this.events.createGroup(request.auth!, input);
  }

  @RequirePermission("user:read")
  @Post("groups/:slug/join")
  @HttpCode(200)
  joinGroup(@Param("slug") slug: string, @Req() request: FastifyRequest): Promise<GroupSummary> {
    return this.events.joinGroup(request.auth!, slug);
  }
}
