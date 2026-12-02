import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import type { PrismaService } from "../../core/database/prisma.service.js";
import type { StorageService } from "../../core/storage/storage.service.js";
import { MediaProcessorService } from "./media.processor.js";

const fixture = readFileSync(path.resolve(process.cwd(), "test/fixtures/exif.jpg"));

function setup() {
  const prisma = {
    media: {
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
      count: vi.fn().mockResolvedValue(0),
    },
    user: {
      count: vi.fn().mockResolvedValue(0),
      update: vi.fn().mockResolvedValue({}),
    },
  };
  const storage = {
    getObject: vi.fn(),
    putObject: vi.fn().mockResolvedValue(undefined),
    deleteObject: vi.fn().mockResolvedValue(undefined),
  };
  const processor = new MediaProcessorService(
    prisma as unknown as PrismaService,
    storage as unknown as StorageService,
  );
  return { prisma, storage, processor };
}

describe("MediaProcessorService", () => {
  it("strips EXIF/GPS and writes WebP variants", async () => {
    const { prisma, storage, processor } = setup();
    prisma.media.findUnique.mockResolvedValue({
      id: "media-1",
      ownerId: "user-1",
      purpose: "avatar",
      status: "processing",
      baseKey: "tmp/user-1/media-1",
      mimeType: "image/jpeg",
      sizeBytes: fixture.byteLength,
      createdAt: new Date(),
    });
    storage.getObject.mockResolvedValue({
      body: fixture,
      contentType: "image/jpeg",
      contentLength: fixture.byteLength,
    });

    await processor.process("media-1");

    const ready = prisma.media.update.mock.calls.find(
      (call) => (call[0] as { data: { status?: string } }).data.status === "ready",
    );
    expect(ready).toBeDefined();
    const variants = (ready?.[0] as { data: { variants: Record<string, { key: string }> } }).data
      .variants;
    expect(Object.keys(variants).sort()).toEqual(["128", "256", "512", "64"]);
    expect(storage.putObject).toHaveBeenCalledTimes(4);

    for (const call of storage.putObject.mock.calls) {
      const input = call[0] as { body: Buffer; contentType: string };
      expect(input.contentType).toBe("image/webp");
      const metadata = await sharp(input.body).metadata();
      expect(metadata.format).toBe("webp");
      expect(metadata.exif).toBeUndefined();
      expect(metadata.icc).toBeUndefined();
    }
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { avatarMediaId: "media-1" } }),
    );
    expect(storage.deleteObject).toHaveBeenCalledWith("private", "tmp/user-1/media-1");
  });

  it("rejects a PHP file renamed to .jpg", async () => {
    const { prisma, storage, processor } = setup();
    const payload = Buffer.from('<?php echo "pwned"; ?>', "utf8");
    prisma.media.findUnique.mockResolvedValue({
      id: "media-2",
      ownerId: "user-1",
      purpose: "post",
      status: "processing",
      baseKey: "tmp/user-1/media-2",
      mimeType: "image/jpeg",
      sizeBytes: payload.byteLength,
      createdAt: new Date(),
    });
    storage.getObject.mockResolvedValue({
      body: payload,
      contentType: "image/jpeg",
      contentLength: payload.byteLength,
    });

    await processor.process("media-2");

    expect(storage.putObject).not.toHaveBeenCalled();
    const failure = prisma.media.update.mock.calls.at(-1)?.[0] as {
      data: { status: string; error: string };
    };
    expect(failure.data.status).toBe("failed");
    expect(failure.data.error).toContain("unsupported file type");
  });
});
