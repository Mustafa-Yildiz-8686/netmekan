"use client";

import { useTranslations } from "next-intl";
import { useRealtime } from "@/components/realtime-provider";

export function PresenceCounter() {
  const t = useTranslations("Rail");
  const { presence, connected } = useRealtime();
  return (
    <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${connected ? "bg-[var(--success)]" : "bg-[var(--warning)]"}`}
      />
      {t("onlineBody", { count: presence })}
    </div>
  );
}
