"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { AdminDashboardResponse } from "@netmekan/contracts";
import { apiGet } from "@/lib/auth-client";

export function AdminDashboard() {
  const t = useTranslations("Admin");
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    apiGet<AdminDashboardResponse>("/admin/dashboard").then((result) => {
      if (result.ok) setData(result.data);
      else setDenied(true);
    });
  }, []);

  if (denied) return <p className="text-sm text-[var(--text-muted)]">404</p>;
  if (!data) return <p className="text-sm text-[var(--text-muted)]">{t("dashboard")}</p>;

  const cards = [
    [t("kpiUsers"), data.kpis.usersTotal, `${data.kpis.usersToday} ${t("newToday")}`],
    [t("kpiThreads"), data.kpis.threadsTotal, `${data.kpis.threadsToday} ${t("newToday")}`],
    [t("kpiPosts"), data.kpis.postsTotal, `${data.kpis.postsToday} ${t("newToday")}`],
    [
      t("kpiReports"),
      data.kpis.reportsOpen,
      `${data.kpis.heldThreads + data.kpis.heldPosts} ${t("held")}`,
    ],
    [t("kpiSanctions"), data.kpis.sanctionsActive, ""],
  ] as const;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black tracking-tight">{t("dashboard")}</h1>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value, hint]) => (
          <div
            key={label}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <p className="text-2xl font-black">{value}</p>
            <p className="text-sm font-medium">{label}</p>
            {hint ? <p className="text-xs text-[var(--text-muted)]">{hint}</p> : null}
          </div>
        ))}
      </div>

      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="text-sm font-semibold">{t("auditTitle")}</h2>
        <ul className="mt-2 divide-y divide-[var(--border)] text-sm">
          {data.recentAudit.map((entry) => (
            <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="font-mono text-xs">{entry.action}</span>
              <span className="text-xs text-[var(--text-muted)]">
                {new Date(entry.createdAt).toLocaleString("tr-TR")}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
