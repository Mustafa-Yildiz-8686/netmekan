"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { HeldItem, HeldQueueResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";

export function HeldQueue() {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<HeldItem[]>([]);

  const load = useCallback(async () => {
    const result = await apiGet<HeldQueueResponse>("/moderation/held");
    if (result.ok) setItems(result.data.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(item: HeldItem, action: "approve" | "delete") {
    await apiPost(`/moderation/held/${item.kind}/${item.id}`, { action }, true);
    await load();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("heldTitle")}</h1>
      {items.length === 0 ? (
        <p className="rounded-[var(--radius-md)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-muted)]">
          {t("heldEmpty")}
        </p>
      ) : null}
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={`${item.kind}-${item.id}`}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="rounded-full bg-[var(--warning)]/10 px-2 py-0.5 font-semibold text-[var(--warning)]">
                {item.kind}
              </span>
              <span>@{item.author.username}</span>
              {item.threadPublicId ? (
                <Link
                  href={`/forum/t/${item.threadPublicId}`}
                  className="text-[var(--link)] hover:underline"
                >
                  {item.threadPublicId}
                </Link>
              ) : null}
            </div>
            {item.title ? <p className="mt-2 font-semibold">{item.title}</p> : null}
            {item.bodyHtml ? (
              <div
                className="prose-netmekan mt-2 text-sm"
                dangerouslySetInnerHTML={{ __html: item.bodyHtml }}
              />
            ) : null}
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={() => act(item, "approve")}>
                {t("approve")}
              </Button>
              <Button size="sm" variant="danger" onClick={() => act(item, "delete")}>
                {t("delete")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
