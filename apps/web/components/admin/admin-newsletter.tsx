"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { NewsletterSubscriberView } from "@netmekan/contracts";
import { apiGet } from "@/lib/auth-client";

export function AdminNewsletter() {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<NewsletterSubscriberView[]>([]);

  useEffect(() => {
    apiGet<NewsletterSubscriberView[]>("/admin/newsletter/subscribers").then((result) => {
      if (result.ok) setItems(result.data);
    });
  }, []);

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("newsletterTitle")}</h1>
      <p className="text-sm text-[var(--text-muted)]">
        {t("newsletterDescription", { count: items.length })}
      </p>
      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 p-3 text-sm">
            <span className="min-w-0 flex-1 truncate">{item.email}</span>
            <span className="text-xs uppercase text-[var(--text-muted)]">{item.locale}</span>
            <span className="text-xs text-[var(--text-muted)]">
              {item.confirmedAt ? new Date(item.confirmedAt).toLocaleDateString() : "—"}
            </span>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="p-4 text-sm text-[var(--text-muted)]">{t("newsletterEmpty")}</li>
        ) : null}
      </ul>
    </section>
  );
}
