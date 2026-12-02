import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  MediaUploadRequest,
  MediaUploadResponse,
  MediaUploadStatus,
} from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { StorageService } from "../../core/storage/storage.service.js";
import type { RequestAuth } from "../auth/auth.types.js";
import {
  ALLOWED_UPLOAD_MIME,
  DAILY_QUOTA_BY_TRUST,
  MAX_BYTES_BY_PURPOSE,
  type MediaPurposeKey,
} from "./media.constants.js";
import { MediaQueueService } from "./media.queue.js";

interface VariantMap {
  [name: string]: { key: string; width: number; height: number };
}

const PUBLIC_VARIANT: Record<MediaPurposeKey, string> = {
  avatar: "128",
  banner: "1600",
  post: "md",
  message: "md",
  verification: "md",
};

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly queue: MediaQueueService,
  ) {}

  async requestUpload(auth: RequestAuth, input: MediaUploadRequest): Promise<MediaUploadResponse> {
    if (!ALLOWED_UPLOAD_MIME.has(input.mimeType)) {
      throw new BadRequestException({
        code: "media.unsupported_type",
        message: "Yalnızca JPEG, PNG, WebP veya AVIF yükleyebilirsin.",
      });
    }
    const maxBytes = MAX_BYTES_BY_PURPOSE[input.purpose];
    if (input.sizeBytes > maxBytes) {
      throw new BadRequestException({
        code: "media.too_large",
        message: `Bu dosya türü için en fazla ${Math.round(maxBytes / 1024 / 1024)} MB yükleyebilirsin.`,
      });
    }

    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const used = await this.prisma.media.aggregate({
      where: {
        ownerId: auth.user.id,
        createdAt: { gte: dayStart },
        status: { not: "failed" },
      },
      _sum: { sizeBytes: true },
    });
    const quota = DAILY_QUOTA_BY_TRUST[auth.user.trustLevel] ?? DAILY_QUOTA_BY_TRUST[0]!;
    if ((used._sum.sizeBytes ?? 0) + input.sizeBytes > quota) {
      throw new BadRequestException({
        code: "media.quota_exceeded",
        message: "Günlük yükleme kotan doldu. Yarın tekrar dene.",
      });
    }

    const mediaId = uuidv7();
    const tempKey = `tmp/${auth.user.id}/${mediaId}`;
    const uploadUrl = await this.storage.presignPut({
      bucket: "private",
      key: tempKey,
      contentType: input.mimeType,
      contentLength: input.sizeBytes,
    });
    const expiresAt = new Date(Date.now() + 5 * 60 * 1_000);

    await this.prisma.media.create({
      data: {
        id: mediaId,
        ownerId: auth.user.id,
        purpose: input.purpose,
        status: "pending",
        baseKey: tempKey,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        altText: input.altText,
        isPublic: true,
      },
    });

    return { id: mediaId, uploadUrl, expiresAt: expiresAt.toISOString() };
  }

  async complete(auth: RequestAuth, mediaId: string): Promise<MediaUploadStatus> {
    const media = await this.prisma.media.findUnique({ where: { id: mediaId } });
    if (!media || media.ownerId !== auth.user.id || media.deletedAt) {
      throw new NotFoundException({ code: "media.not_found", message: "Yükleme bulunamadı." });
    }
    if (media.status !== "pending") {
      return this.status(auth, mediaId);
    }

    const head = await this.storage.headObject("private", media.baseKey ?? "");
    if (!head) {
      throw new BadRequestException({
        code: "media.upload_missing",
        message: "Dosya yüklenmemiş. Tekrar dene.",
      });
    }
    if (head.contentLength !== media.sizeBytes) {
      throw new BadRequestException({
        code: "media.size_mismatch",
        message: "Dosya boyutu bildirilenle eşleşmiyor.",
      });
    }
    if (head.contentType && head.contentType.split(";")[0] !== media.mimeType) {
      throw new BadRequestException({
        code: "media.type_mismatch",
        message: "Dosya türü bildirilenle eşleşmiyor.",
      });
    }

    await this.prisma.media.update({
      where: { id: media.id },
      data: { status: "processing" },
    });
    await this.queue.enqueue(media.id);
    return { id: media.id, status: "processing", url: null, error: null };
  }

  async status(auth: RequestAuth, mediaId: string): Promise<MediaUploadStatus> {
    const media = await this.prisma.media.findUnique({ where: { id: mediaId } });
    if (!media || media.ownerId !== auth.user.id || media.deletedAt) {
      throw new NotFoundException({ code: "media.not_found", message: "Medya bulunamadı." });
    }
    return {
      id: media.id,
      status: media.status,
      url:
        media.status === "ready"
          ? `/api/v1/media/public/${media.id}/${PUBLIC_VARIANT[media.purpose as MediaPurposeKey]}?v=${media.updatedAt.getTime()}`
          : null,
      error: media.status === "failed" ? (media.error ?? "processing_failed") : null,
    };
  }

  async publicObject(
    mediaId: string,
    variant: string,
  ): Promise<{ body: Buffer; contentType: string }> {
    const media = await this.prisma.media.findUnique({ where: { id: mediaId } });
    if (!media || media.status !== "ready" || !media.isPublic || media.deletedAt) {
      throw new NotFoundException({ code: "media.not_found", message: "Medya bulunamadı." });
    }
    const variants = (media.variants ?? {}) as VariantMap;
    const selected = variants[variant];
    if (!selected) {
      throw new NotFoundException({ code: "media.not_found", message: "Medya bulunamadı." });
    }
    const object = await this.storage.getObject("public", selected.key);
    return { body: object.body, contentType: object.contentType ?? "image/webp" };
  }

  async privateObject(
    auth: RequestAuth,
    mediaId: string,
    variant?: string,
  ): Promise<{ body: Buffer; contentType: string }> {
    const media = await this.prisma.media.findUnique({ where: { id: mediaId } });
    if (!media || media.status !== "ready" || media.deletedAt) {
      throw new NotFoundException({ code: "media.not_found", message: "Medya bulunamadı." });
    }
    if (media.ownerId !== auth.user.id) {
      throw new ForbiddenException({ code: "media.forbidden", message: "Bu medyaya erişemezsin." });
    }
    const variants = (media.variants ?? {}) as VariantMap;
    const fallback = PUBLIC_VARIANT[media.purpose as MediaPurposeKey];
    const selected = variants[variant ?? fallback] ?? Object.values(variants).at(-1);
    if (!selected) {
      throw new NotFoundException({ code: "media.not_found", message: "Medya bulunamadı." });
    }
    const object = await this.storage.getObject("public", selected.key);
    return { body: object.body, contentType: object.contentType ?? "image/webp" };
  }

  async remove(auth: RequestAuth, mediaId: string): Promise<void> {
    const media = await this.prisma.media.findUnique({ where: { id: mediaId } });
    if (!media || media.ownerId !== auth.user.id || media.deletedAt) {
      throw new NotFoundException({ code: "media.not_found", message: "Medya bulunamadı." });
    }

    const variants = (media.variants ?? {}) as VariantMap;
    await Promise.all(
      Object.values(variants).map((variant) => this.storage.deleteObject("public", variant.key)),
    );
    await this.prisma.$transaction([
      this.prisma.media.update({
        where: { id: media.id },
        data: { deletedAt: new Date(), status: "failed", variants: {} },
      }),
      this.prisma.user.updateMany({
        where: { avatarMediaId: media.id },
        data: { avatarMediaId: null },
      }),
      this.prisma.user.updateMany({
        where: { bannerMediaId: media.id },
        data: { bannerMediaId: null },
      }),
    ]);
  }
}
