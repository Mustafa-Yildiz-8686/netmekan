"use client";

import Image from "next/image";
import { useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { MediaUploadResponse, MediaUploadStatus } from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

const TARGETS = {
  avatar: { width: 512, height: 512 },
  banner: { width: 1600, height: 500 },
} as const;

async function cropToBlob(file: File, purpose: "avatar" | "banner"): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const target = TARGETS[purpose];
  const sourceRatio = bitmap.width / bitmap.height;
  const targetRatio = target.width / target.height;

  let sourceWidth = bitmap.width;
  let sourceHeight = bitmap.height;
  if (sourceRatio > targetRatio) {
    sourceWidth = bitmap.height * targetRatio;
  } else {
    sourceHeight = bitmap.width / targetRatio;
  }
  const sourceX = (bitmap.width - sourceWidth) / 2;
  const sourceY = (bitmap.height - sourceHeight) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");
  context.drawImage(
    bitmap,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    target.width,
    target.height,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.9),
  );
  if (!blob) throw new Error("Could not encode image");
  return blob;
}

export function ImageUploader({
  purpose,
  label,
  hint,
  currentUrl,
  onUploaded,
}: {
  purpose: "avatar" | "banner";
  label: string;
  hint: string;
  currentUrl?: string | null;
  onUploaded: (url: string) => void;
}) {
  const t = useTranslations("Settings");
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl ?? null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    setPending(true);
    try {
      const blob = await cropToBlob(file, purpose);
      const request = await apiPost<MediaUploadResponse>(
        "/media/uploads",
        {
          purpose,
          mimeType: "image/webp",
          sizeBytes: blob.size,
        },
        true,
      );
      if (!request.ok) throw new Error(request.error.message);

      const put = await fetch(request.data.uploadUrl, {
        method: "PUT",
        headers: { "content-type": "image/webp" },
        body: blob,
      });
      if (!put.ok) throw new Error(`Upload failed (${put.status})`);

      const complete = await apiPost<MediaUploadStatus>(
        `/media/uploads/${request.data.id}/complete`,
        {},
        true,
      );
      if (!complete.ok) throw new Error(complete.error.message);

      for (let attempt = 0; attempt < 20; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 750));
        const status = await apiGet<MediaUploadStatus>(`/media/uploads/${request.data.id}`);
        if (status.ok && status.data.status === "ready" && status.data.url) {
          setPreview(status.data.url);
          onUploaded(status.data.url);
          return;
        }
        if (status.ok && status.data.status === "failed") break;
      }
      throw new Error("processing timed out");
    } catch {
      setError(t("uploadFailed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      {preview ? (
        <Image
          src={preview}
          alt=""
          width={purpose === "avatar" ? 128 : 640}
          height={purpose === "avatar" ? 128 : 200}
          unoptimized
          className={
            purpose === "avatar"
              ? "size-24 rounded-full border border-[var(--border)] object-cover"
              : "h-32 w-full max-w-lg rounded-[var(--radius-md)] border border-[var(--border)] object-cover"
          }
        />
      ) : null}
      <p className="text-xs text-[var(--text-muted)]">{hint}</p>
      {error ? (
        <p role="alert" className="text-xs font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        onChange={upload}
      />
      <Button
        variant="secondary"
        size="sm"
        disabled={pending}
        onClick={() => inputRef.current?.click()}
      >
        {pending ? t("uploading") : purpose === "avatar" ? t("uploadAvatar") : t("uploadBanner")}
      </Button>
    </div>
  );
}
