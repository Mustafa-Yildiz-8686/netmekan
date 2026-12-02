"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { ForumIndexResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/auth-client";

const TYPE_LABEL: Record<string, string> = {
  qa: "Q&A",
  debate: "Debate",
  announcement: "Announcement",
  news: "News",
};

export function ForumIndex() {
  const t = useTranslations("Forum");
  const locale = useLocale();
  const [data, setData] = useState<ForumIndexResponse | null>(null);

  useEffect(() => {
    apiGet<ForumIndexResponse>(`/forum/categories?locale=${locale}`).then((result) => {
      if (result.ok) setData(result.data);
    });
  }, [locale]);

  if (!data) {
    return <p className="py-10 text-sm text-[var(--text-muted)]">{t("indexDescription")}</p>;
  }

  return (
    <div className="mx-auto max-w-5xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("indexTitle")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("indexDescription")}</p>
      </header>

      <div className="mt-6 space-y-8">
        {data.categories.map((category) => (
          <section key={category.id}>
            <h2 className="text-sm font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
              {category.name}
            </h2>
            {category.description ? (
              <p className="mt-1 text-xs text-[var(--text-muted)]">{category.description}</p>
            ) : null}
            <ul className="mt-3 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
              {category.boards.map((board) => (
                <li key={board.id}>
                  <Link
                    href={`/forum/b/${board.slug}`}
                    className="flex items-center gap-4 px-4 py-3 hover:bg-[var(--surface-2)]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{board.name}</span>
                        {TYPE_LABEL[board.type] ? (
                          <span className="rounded-full bg-[var(--primary)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--primary)]">
                            {TYPE_LABEL[board.type]}
                          </span>
                        ) : null}
                      </span>
                      {board.description ? (
                        <span className="mt-0.5 block truncate text-xs text-[var(--text-muted)]">
                          {board.description}
                        </span>
                      ) : null}
                    </span>
                    <span className="hidden text-right text-xs text-[var(--text-muted)] sm:block">
                      <span className="block">
                        {board.threadCount} {t("threads")}
                      </span>
                      <span className="block">
                        {board.postCount} {t("posts")}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
