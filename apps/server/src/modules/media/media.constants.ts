import type { MediaPurpose } from "@netmekan/contracts";

export type MediaPurposeKey = MediaPurpose | "message" | "verification";

export interface VariantSpec {
  name: string;
  width: number;
  height?: number;
  fit: "cover" | "inside";
}

export const VARIANTS: Record<MediaPurposeKey, VariantSpec[]> = {
  avatar: [
    { name: "64", width: 64, height: 64, fit: "cover" },
    { name: "128", width: 128, height: 128, fit: "cover" },
    { name: "256", width: 256, height: 256, fit: "cover" },
    { name: "512", width: 512, height: 512, fit: "cover" },
  ],
  banner: [
    { name: "800", width: 800, height: 250, fit: "cover" },
    { name: "1600", width: 1600, height: 500, fit: "cover" },
  ],
  post: [
    { name: "thumb", width: 320, fit: "inside" },
    { name: "md", width: 960, fit: "inside" },
    { name: "lg", width: 1600, fit: "inside" },
  ],
  message: [
    { name: "thumb", width: 320, fit: "inside" },
    { name: "md", width: 960, fit: "inside" },
  ],
  verification: [{ name: "md", width: 960, fit: "inside" }],
};

export const MAX_BYTES_BY_PURPOSE: Record<MediaPurposeKey, number> = {
  avatar: 5 * 1024 * 1024,
  banner: 8 * 1024 * 1024,
  post: 10 * 1024 * 1024,
  message: 10 * 1024 * 1024,
  verification: 10 * 1024 * 1024,
};

/** Daily upload quota per trust level, in bytes. */
export const DAILY_QUOTA_BY_TRUST: Record<number, number> = {
  0: 10 * 1024 * 1024,
  1: 50 * 1024 * 1024,
  2: 200 * 1024 * 1024,
  3: 500 * 1024 * 1024,
  4: 1_000 * 1024 * 1024,
};

export const ALLOWED_UPLOAD_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export const PROCESSABLE_MIME = ALLOWED_UPLOAD_MIME;
