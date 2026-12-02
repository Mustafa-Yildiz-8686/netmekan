"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { AdminDashboardResponse, AdminMetricsResponse } from "@netmekan/contracts";
import { apiGet } from "@/lib/auth-client";

export function AdminDashboard() {
  const t = useTranslations("Admin");
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [metrics, setMetrics] = useState<AdminMetricsResponse["items"]>([]);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    apiGet<AdminDashboardResponse>("/admin/dashboard").then((result) => {
      if (result.ok) setData(result.data);
      else setDenied(true);
    });
    apiGet<AdminMetricsResponse>("/admin/metrics").then((result) => {
      if (result.ok) setMetrics(result.data.items.slice(0, 7));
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

      {metrics.length > 0 ? (
        <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-sm font-semibold">{t("dashboard")} · 7 gün</h2>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--text-muted)]">
                  <th className="py-1 pr-3">date</th>
                  <th className="py-1 pr-3">users</th>
                  <th className="py-1 pr-3">active</th>
                  <th className="py-1 pr-3">threads</th>
                  <th className="py-1 pr-3">posts</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((metric) => (
                  <tr key={metric.date} className="border-b border-[var(--border)] last:border-0">
                    <td className="py-1 pr-3 font-mono text-xs">{metric.date}</td>
                    <td className="py-1 pr-3">{metric.usersNew}</td>
                    <td className="py-1 pr-3">{metric.usersActive}</td>
                    <td className="py-1 pr-3">{metric.threads}</td>
                    <td className="py-1 pr-3">{metric.posts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
