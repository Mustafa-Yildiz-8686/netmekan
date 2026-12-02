"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { ReportQueueResponse, ReportView } from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

export function ReportQueue() {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<ReportView[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<ReportQueueResponse>("/moderation/reports?status=open");
    if (result.ok) setItems(result.data.items);
    else setError(result.error.message);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(report: ReportView, action: "claim" | "resolve" | "dismiss") {
    const result = await apiPost(
      `/moderation/reports/${report.id}`,
      { action, resolution: notes[report.id] || undefined },
      true,
    );
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    await load();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("reportsTitle")}</h1>
      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}
      {items.length === 0 ? (
        <p className="rounded-[var(--radius-md)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-muted)]">
          {t("reportsEmpty")}
        </p>
      ) : null}
      <ul className="space-y-3">
        {items.map((report) => (
          <li
            key={report.id}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-[var(--warning)]/10 px-2 py-0.5 text-xs font-semibold text-[var(--warning)]">
                {report.reason}
              </span>
              <span className="text-[var(--text-muted)]">
                {report.targetType}:{report.targetId}
              </span>
              <span className="ml-auto text-xs text-[var(--text-muted)]">
                {t("reporter")}: @{report.reporter.username}
              </span>
            </div>
            {report.details ? <p className="mt-2 text-sm">{report.details}</p> : null}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="min-w-52 flex-1">
                <Input
                  label={t("resolution")}
                  value={notes[report.id] ?? ""}
                  onChange={(event) =>
                    setNotes((current) => ({ ...current, [report.id]: event.target.value }))
                  }
                />
              </div>
              <Button size="sm" variant="secondary" onClick={() => act(report, "claim")}>
                {t("claim")}
              </Button>
              <Button size="sm" onClick={() => act(report, "resolve")}>
                {t("resolve")}
              </Button>
              <Button size="sm" variant="danger" onClick={() => act(report, "dismiss")}>
                {t("dismiss")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
