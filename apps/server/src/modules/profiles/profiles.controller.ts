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
  MemberListQuerySchema,
  MuteRequestSchema,
  ProfileUpdateSchema,
  type DashboardResponse,
  type MemberListQuery,
  type MemberListResponse,
  type MuteRequest,
  type ProfileUpdate,
  type PublicProfile,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { ProfilesService } from "./profiles.service.js";

@Controller()
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Public()
  @Get("users/:username")
  getProfile(
    @Param("username") username: string,
    @Req() request: FastifyRequest,
  ): Promise<PublicProfile> {
    return this.profiles.getProfile(request.auth?.user.id, username);
  }

  @RequirePermission("user:update")
  @Patch("me/profile")
  updateProfile(
    @Body(new ZodValidationPipe(ProfileUpdateSchema)) input: ProfileUpdate,
    @Req() request: FastifyRequest,
  ): Promise<PublicProfile> {
    return this.profiles.updateProfile(request.auth!.user.id, input);
  }

  @RequirePermission("user:follow")
  @Post("users/:id/follow")
  @HttpCode(200)
  follow(
    @Param("id") targetId: string,
    @Req() request: FastifyRequest,
  ): Promise<{ following: true }> {
    return this.profiles.follow(request.auth!.user.id, targetId);
  }

  @RequirePermission("user:follow")
  @Delete("users/:id/follow")
  @HttpCode(200)
  unfollow(
    @Param("id") targetId: string,
    @Req() request: FastifyRequest,
  ): Promise<{ following: false }> {
    return this.profiles.unfollow(request.auth!.user.id, targetId);
  }

  @RequirePermission("user:block")
  @Post("users/:id/block")
  @HttpCode(200)
  block(@Param("id") targetId: string, @Req() request: FastifyRequest): Promise<{ blocked: true }> {
    return this.profiles.block(request.auth!.user.id, targetId);
  }

  @RequirePermission("user:block")
  @Delete("users/:id/block")
  @HttpCode(200)
  unblock(
    @Param("id") targetId: string,
    @Req() request: FastifyRequest,
  ): Promise<{ blocked: false }> {
    return this.profiles.unblock(request.auth!.user.id, targetId);
  }

  @RequirePermission("user:mute")
  @Post("users/:id/mute")
  @HttpCode(200)
  mute(
    @Param("id") targetId: string,
    @Body(new ZodValidationPipe(MuteRequestSchema)) input: MuteRequest,
    @Req() request: FastifyRequest,
  ): Promise<{ muted: true }> {
    return this.profiles.mute(request.auth!.user.id, targetId, input);
  }

  @RequirePermission("user:mute")
  @Delete("users/:id/mute")
  @HttpCode(200)
  unmute(@Param("id") targetId: string, @Req() request: FastifyRequest): Promise<{ muted: false }> {
    return this.profiles.unmute(request.auth!.user.id, targetId);
  }

  @Public()
  @Get("members")
  members(
    @Query(new ZodValidationPipe(MemberListQuerySchema)) query: MemberListQuery,
  ): Promise<MemberListResponse> {
    return this.profiles.members(query);
  }

  @RequirePermission("user:read")
  @Get("me/dashboard")
  dashboard(@Req() request: FastifyRequest): Promise<DashboardResponse> {
    return this.profiles.dashboard(request.auth!.user.id);
  }
}
