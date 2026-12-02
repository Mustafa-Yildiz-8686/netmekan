import { Body, Controller, Delete, Get, HttpCode, Param, Post, Res } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import {
  MediaUploadRequestSchema,
  type MediaUploadRequest,
  type MediaUploadResponse,
  type MediaUploadStatus,
} from "@netmekan/contracts";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { Public, RequirePermission } from "../../core/security/auth.decorators.js";
import { MediaService } from "./media.service.js";

@Controller()
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @RequirePermission("media:upload")
  @Post("media/uploads")
  @HttpCode(200)
  requestUpload(
    @Body(new ZodValidationPipe(MediaUploadRequestSchema)) input: MediaUploadRequest,
    @Req() request: FastifyRequest,
  ): Promise<MediaUploadResponse> {
    return this.media.requestUpload(request.auth!, input);
  }

  @RequirePermission("media:upload")
  @Post("media/uploads/:id/complete")
  @HttpCode(200)
  complete(
    @Param("id") mediaId: string,
    @Req() request: FastifyRequest,
  ): Promise<MediaUploadStatus> {
    return this.media.complete(request.auth!, mediaId);
  }

  @RequirePermission("media:upload")
  @Get("media/uploads/:id")
  status(@Param("id") mediaId: string, @Req() request: FastifyRequest): Promise<MediaUploadStatus> {
    return this.media.status(request.auth!, mediaId);
  }

  @Public()
  @Get("media/public/:id/:variant")
  async publicMedia(
    @Param("id") mediaId: string,
    @Param("variant") variant: string,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const object = await this.media.publicObject(mediaId, variant);
    reply
      .header("content-type", object.contentType)
      .header("cache-control", "public, max-age=31536000, immutable")
      .header("x-content-type-options", "nosniff")
      .header("content-disposition", "inline")
      .send(object.body);
  }

  @RequirePermission("user:read")
  @Get("media/:id")
  async privateMedia(
    @Param("id") mediaId: string,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    const object = await this.media.privateObject(request.auth!, mediaId);
    reply
      .header("content-type", object.contentType)
      .header("cache-control", "private, no-store")
      .header("x-content-type-options", "nosniff")
      .header("content-disposition", "inline")
      .send(object.body);
  }

  @RequirePermission("media:delete")
  @Delete("media/:id")
  @HttpCode(204)
  async remove(@Param("id") mediaId: string, @Req() request: FastifyRequest): Promise<void> {
    await this.media.remove(request.auth!, mediaId);
  }
}
