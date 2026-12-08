"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { NewsListResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/auth-client";

export function NewsIndex() {
  const t = useTranslations("News");
  const locale = useLocale();
  const [data, setData] = useState<NewsListResponse | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [items, setItems] = useState<NewsListResponse["items"]>([]);

  useEffect(() => {
    apiGet<NewsListResponse>(`/news?limit=20&locale=${locale}`).then((result) => {
      if (result.ok) {
        setData(result.data);
        setItems(result.data.items);
        setCursor(result.data.nextCursor);
      }
    });
  }, [locale]);

  async function more() {
    if (!cursor) return;
    const result = await apiGet<NewsListResponse>(`/news?limit=20&cursor=${cursor}`);
    if (result.ok) {
      setItems((current) => [...current, ...result.data.items]);
      setCursor(result.data.nextCursor);
    }
  }

  const formatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="mx-auto max-w-4xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
        <Link
          href="/newsletter"
          className="mt-3 inline-block text-sm text-[var(--link)] hover:underline"
        >
          {t("newsletterCta")}
        </Link>
      </header>

      <ul className="mt-6 divide-y divide-[var(--border)]">
        {items.map((item) => (
          <li key={item.id} className="flex gap-4 py-4">
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.imageUrl}
                alt=""
                width={128}
                height={96}
                loading="lazy"
                className="hidden h-24 w-32 rounded-[var(--radius-md)] object-cover sm:block"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-xs text-[var(--text-muted)]">
                {item.source.name} · {formatter.format(new Date(item.publishedAt))}
                {item.category ? ` · ${item.category}` : ""}
              </p>
              <h2 className="mt-1 text-lg font-semibold">
                <Link href={`/news/${item.publicId}`} className="hover:text-[var(--primary)]">
                  {item.title}
                </Link>
              </h2>
              {item.summary ? (
                <p className="mt-1 line-clamp-2 text-sm text-[var(--text-muted)]">{item.summary}</p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      {items.length === 0 && data ? (
        <p className="py-10 text-sm text-[var(--text-muted)]">{t("empty")}</p>
      ) : null}

      {cursor ? (
        <button
          type="button"
          onClick={more}
          className="mt-4 rounded-[var(--radius-md)] border border-[var(--border)] px-4 py-2 text-sm hover:bg-[var(--surface-2)]"
        >
          {t("more")}
        </button>
      ) : null}
    </div>
  );
}
