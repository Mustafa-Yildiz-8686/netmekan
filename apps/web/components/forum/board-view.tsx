"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { ThreadListResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/auth-client";

type Sort = "latest" | "newest" | "top";

export function BoardView({ slug }: { slug: string }) {
  const t = useTranslations("Forum");
  const locale = useLocale();
  const [data, setData] = useState<ThreadListResponse | null>(null);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<Sort>("latest");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await apiGet<ThreadListResponse>(
      `/forum/boards/${encodeURIComponent(slug)}?page=${page}&sort=${sort}&locale=${locale}`,
    );
    if (result.ok) setData(result.data);
    setLoading(false);
  }, [slug, page, sort, locale]);

  useEffect(() => {
    void load();
  }, [load]);

  const dateFormatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="mx-auto max-w-5xl py-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <p className="text-xs text-[var(--text-muted)]">
            <Link href="/forum" className="hover:underline">
              {t("indexTitle")}
            </Link>
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight">{data?.board.name ?? slug}</h1>
        </div>
        <Link
          href={`/forum/new?board=${encodeURIComponent(slug)}`}
          className="inline-flex h-10 items-center rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)]"
        >
          {t("newThread")}
        </Link>
      </div>

      <div className="mt-4 flex gap-2">
        {(["latest", "newest", "top"] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={sort === value ? "primary" : "secondary"}
            onClick={() => {
              setSort(value);
              setPage(1);
            }}
          >
            {value === "latest"
              ? t("sortLatest")
              : value === "newest"
                ? t("sortNewest")
                : t("sortTop")}
          </Button>
        ))}
      </div>

      <div className="mt-4 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {data?.items.length === 0 ? (
          <p className="p-6 text-sm text-[var(--text-muted)]">{t("noThreads")}</p>
        ) : null}
        {data?.items.map((thread) => (
          <article key={thread.id} className="flex gap-3 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface-2)] text-sm font-bold text-[var(--text-muted)]">
              {thread.author.displayName.slice(0, 2).toLocaleUpperCase("tr-TR")}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {thread.isPinned ? (
                  <span className="rounded-full bg-[var(--primary)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--primary)]">
                    {t("pinned")}
                  </span>
                ) : null}
                {thread.status === "locked" ? (
                  <span className="rounded-full bg-[var(--danger)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--danger)]">
                    {t("locked")}
                  </span>
                ) : null}
                <Link
                  href={`/forum/t/${thread.publicId}`}
                  className="font-semibold hover:text-[var(--link)]"
                >
                  {thread.title}
                </Link>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-[var(--text-muted)]">{thread.excerpt}</p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {thread.author.displayName} · TL{thread.author.trustLevel} · {thread.replyCount}{" "}
                {t("replies")} · {thread.viewCount} {t("views")}
                {thread.lastPostAt
                  ? ` · ${t("lastPost")}: ${dateFormatter.format(new Date(thread.lastPostAt))}`
                  : ""}
              </p>
            </div>
          </article>
        ))}
      </div>

      {data && data.pageCount > 1 ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            disabled={page <= 1 || loading}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            {t("previous")}
          </Button>
          <span className="text-sm text-[var(--text-muted)]">
            {data.page} / {data.pageCount}
          </span>
          <Button
            variant="secondary"
            disabled={page >= data.pageCount || loading}
            onClick={() => setPage((value) => value + 1)}
          >
            {t("next")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
