"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { AuditLogResponse } from "@netmekan/contracts";
import { apiGet } from "@/lib/auth-client";

export function AdminAudit() {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<AuditLogResponse["items"]>([]);

  useEffect(() => {
    apiGet<AuditLogResponse>("/admin/audit").then((result) => {
      if (result.ok) setItems(result.data.items);
    });
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("auditTitle")}</h1>
      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] text-sm">
        {items.map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-center gap-2 p-3">
            <span className="font-mono text-xs">{entry.action}</span>
            <span className="text-xs text-[var(--text-muted)]">
              {entry.actorId ? `actor:${entry.actorId.slice(0, 8)}` : "system"}
            </span>
            {entry.targetType ? (
              <span className="text-xs text-[var(--text-muted)]">
                {entry.targetType}:{entry.targetId?.slice(0, 8)}
              </span>
            ) : null}
            <span className="ml-auto text-xs text-[var(--text-muted)]">
              {new Date(entry.createdAt).toLocaleString("tr-TR")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
