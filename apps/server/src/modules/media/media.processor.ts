import { Injectable, Logger } from "@nestjs/common";
import { createHash } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import { PrismaService } from "../../core/database/prisma.service.js";
import { StorageService } from "../../core/storage/storage.service.js";
import {
  ALLOWED_UPLOAD_MIME,
  MAX_BYTES_BY_PURPOSE,
  VARIANTS,
  type MediaPurposeKey,
} from "./media.constants.js";

const MAX_PIXELS = 40_000_000;

@Injectable()
export class MediaProcessorService {
  private readonly logger = new Logger(MediaProcessorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async process(mediaId: string): Promise<void> {
    const media = await this.prisma.media.findUnique({ where: { id: mediaId } });
    if (!media || media.status !== "processing") return;

    const tempKey = media.baseKey ?? `tmp/${media.ownerId}/${media.id}`;
    try {
      const object = await this.storage.getObject("private", tempKey);
      if (object.body.byteLength > MAX_BYTES_BY_PURPOSE[media.purpose as MediaPurposeKey]) {
        throw new Error("file exceeds purpose limit");
      }

      const detected = await fileTypeFromBuffer(object.body);
      if (!detected || !ALLOWED_UPLOAD_MIME.has(detected.mime)) {
        throw new Error(`unsupported file type: ${detected?.mime ?? "unknown"}`);
      }
      if (detected.mime !== media.mimeType) {
        throw new Error(`mime mismatch: declared ${media.mimeType}, detected ${detected.mime}`);
      }

      const metadata = await sharp(object.body, {
        failOn: "error",
        limitInputPixels: MAX_PIXELS,
      })
        .rotate()
        .metadata();
      if (!metadata.width || !metadata.height) throw new Error("image has no dimensions");
      if (metadata.width * metadata.height > MAX_PIXELS) throw new Error("image too large");

      const sha256 = createHash("sha256").update(object.body).digest("hex");
      const perceptualHash = await this.averageHash(object.body);
      const now = new Date();
      const baseKey = `media/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${media.id}`;

      const variants: Record<string, { key: string; width: number; height: number }> = {};
      for (const spec of VARIANTS[media.purpose as MediaPurposeKey]) {
        const pipeline = sharp(object.body, { failOn: "error", limitInputPixels: MAX_PIXELS })
          .rotate()
          .resize({
            width: spec.width,
            height: spec.height,
            fit: spec.fit,
            withoutEnlargement: spec.fit === "inside",
          })
          .webp({ quality: 82 });
        const buffer = await pipeline.toBuffer({ resolveWithObject: true });
        const key = `${baseKey}/${spec.name}.webp`;
        await this.storage.putObject({
          bucket: "public",
          key,
          body: buffer.data,
          contentType: "image/webp",
        });
        variants[spec.name] = {
          key,
          width: buffer.info.width,
          height: buffer.info.height,
        };
      }

      await this.prisma.media.update({
        where: { id: media.id },
        data: {
          status: "ready",
          baseKey,
          width: metadata.width,
          height: metadata.height,
          sha256,
          perceptualHash,
          variants,
          error: null,
        },
      });

      if (media.purpose === "avatar" || media.purpose === "banner") {
        await this.attachProfileMedia(media.id, media.ownerId, media.purpose, media.createdAt);
      }

      await this.storage.deleteObject("private", tempKey);
      this.logger.log(`Media ${media.id} processed (${media.purpose})`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "unknown processing error";
      this.logger.warn(`Media ${media.id} failed: ${message}`);
      await this.prisma.media.update({
        where: { id: media.id },
        data: { status: "failed", error: message.slice(0, 300) },
      });
      await this.storage.deleteObject("private", tempKey);
    }
  }

  async cleanupOrphans(): Promise<void> {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1_000);
    const orphans = await this.prisma.media.findMany({
      where: { status: "pending", createdAt: { lt: cutoff } },
      take: 100,
    });
    for (const media of orphans) {
      await this.storage.deleteObject(
        "private",
        media.baseKey ?? `tmp/${media.ownerId}/${media.id}`,
      );
      await this.prisma.media.update({
        where: { id: media.id },
        data: { status: "failed", error: "upload_expired" },
      });
    }
    if (orphans.length > 0) this.logger.log(`Cleaned ${orphans.length} orphaned uploads`);
  }

  private async attachProfileMedia(
    mediaId: string,
    ownerId: string,
    purpose: string,
    createdAt: Date,
  ): Promise<void> {
    const newer = await this.prisma.media.count({
      where: {
        ownerId,
        purpose: purpose as "avatar" | "banner",
        createdAt: { gt: createdAt },
        status: { not: "failed" },
        id: { not: mediaId },
      },
    });
    if (newer > 0) return;
    await this.prisma.user.update({
      where: { id: ownerId },
      data: purpose === "avatar" ? { avatarMediaId: mediaId } : { bannerMediaId: mediaId },
    });
  }

  private async averageHash(buffer: Buffer): Promise<string> {
    const { data } = await sharp(buffer, { failOn: "error", limitInputPixels: MAX_PIXELS })
      .rotate()
      .resize(8, 8, { fit: "fill" })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const average = data.reduce((sum, value) => sum + value, 0) / data.length;
    let bits = "";
    for (const value of data) bits += value >= average ? "1" : "0";
    return bits
      .match(/.{4}/g)!
      .map((nibble) => Number.parseInt(nibble, 2).toString(16))
      .join("");
  }
}
