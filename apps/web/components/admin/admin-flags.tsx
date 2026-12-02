"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { AdminFlagsResponse } from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

export function AdminFlags() {
  const t = useTranslations("Admin");
  const [flags, setFlags] = useState<AdminFlagsResponse["flags"]>([]);

  const load = useCallback(async () => {
    const result = await apiGet<AdminFlagsResponse>("/admin/flags");
    if (result.ok) setFlags(result.data.flags);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(key: string, enabled: boolean) {
    const result = await apiPost<AdminFlagsResponse>(`/admin/flags/${key}`, { enabled }, true);
    if (result.ok) setFlags(result.data.flags);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("flagsTitle")}</h1>
      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {flags.map((flag) => (
          <li key={flag.key} className="flex items-center gap-3 p-3 text-sm">
            <span className="font-mono">{flag.key}</span>
            <span className="text-xs text-[var(--text-muted)]">{flag.updatedBy ?? "seed"}</span>
            <label className="ml-auto flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4 accent-[var(--primary)]"
                checked={flag.enabled}
                onChange={(event) => void toggle(flag.key, event.target.checked)}
              />
              {flag.enabled ? t("enabled") : t("disabled")}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
