"use client";

import * as AvatarPrimitive from "@radix-ui/react-avatar";
import { cn } from "../lib/cn";

const sizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-16 text-xl",
} as const;

export interface AvatarProps {
  src?: string;
  alt?: string;
  fallback: string;
  size?: keyof typeof sizes;
  className?: string;
}

export function Avatar({ src, alt = "", fallback, size = "md", className }: AvatarProps) {
  return (
    <AvatarPrimitive.Root
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface-2)] font-semibold text-[var(--text-muted)]",
        sizes[size],
        className,
      )}
    >
      {src ? (
        <AvatarPrimitive.Image src={src} alt={alt} className="size-full object-cover" />
      ) : null}
      <AvatarPrimitive.Fallback
        delayMs={src ? 300 : 0}
        className="flex size-full items-center justify-center"
      >
        {fallback.slice(0, 2).toLocaleUpperCase("tr-TR")}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
