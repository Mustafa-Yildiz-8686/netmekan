"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { LegalRequestView } from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

export function AdminLegal() {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<LegalRequestView[]>([]);

  const load = useCallback(async () => {
    const result = await apiGet<{ items: LegalRequestView[] }>("/moderation/legal");
    if (result.ok) setItems(result.data.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(id: string, status: "in_review" | "actioned" | "refused") {
    await apiPost(`/moderation/legal/${id}`, { status }, true);
    await load();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("legalTitle")}</h1>
      {items.length === 0 ? (
        <p className="rounded-[var(--radius-md)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-muted)]">
          {t("noLegal")}
        </p>
      ) : null}
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 text-sm"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="rounded-full bg-[var(--warning)]/10 px-2 py-0.5 font-semibold text-[var(--warning)]">
                {item.status}
              </span>
              <span>{item.requesterName}</span>
              <span>{item.requesterEmail}</span>
              <span className="ml-auto">
                {item.deadline ? new Date(item.deadline).toLocaleString("tr-TR") : "—"}
              </span>
            </div>
            <p className="mt-2 font-mono text-xs">{item.url}</p>
            <p className="mt-2">{item.claim}</p>
            {item.details ? <p className="mt-1 text-[var(--text-muted)]">{item.details}</p> : null}
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => act(item.id, "in_review")}>
                {t("markReview")}
              </Button>
              <Button size="sm" onClick={() => act(item.id, "actioned")}>
                {t("resolve")}
              </Button>
              <Button size="sm" variant="danger" onClick={() => act(item.id, "refused")}>
                {t("refuse")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
