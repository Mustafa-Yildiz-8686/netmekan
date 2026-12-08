"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { NewsItemView } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/auth-client";

export function NewsDetail({ publicId }: { publicId: string }) {
  const t = useTranslations("News");
  const locale = useLocale();
  const [item, setItem] = useState<NewsItemView | null>(null);

  useEffect(() => {
    apiGet<NewsItemView>(`/news/${publicId}`).then((result) => {
      if (result.ok) setItem(result.data);
    });
  }, [publicId]);

  const formatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "long",
    timeStyle: "short",
  });

  if (!item) {
    return <p className="py-10 text-sm text-[var(--text-muted)]">{t("notFound")}</p>;
  }

  return (
    <article className="mx-auto max-w-3xl py-8">
      <Link href="/news" className="text-sm text-[var(--link)] hover:underline">
        ← {t("title")}
      </Link>
      <p className="mt-4 text-xs uppercase tracking-[0.14em] text-[var(--text-muted)]">
        {item.source.name} · {formatter.format(new Date(item.publishedAt))}
      </p>
      <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight">{item.title}</h1>
      {item.author ? <p className="mt-2 text-sm text-[var(--text-muted)]">{item.author}</p> : null}
      {item.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.imageUrl}
          alt=""
          className="mt-4 max-h-96 w-full rounded-[var(--radius-lg)] object-cover"
        />
      ) : null}
      {item.summary ? <p className="mt-4 text-base leading-7">{item.summary}</p> : null}
      <p className="mt-3 text-xs text-[var(--text-muted)]">{t("summaryNote")}</p>
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="mt-4 inline-block rounded-[var(--radius-md)] bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast)]"
      >
        {t("readOriginal")}
      </a>
      <p className="mt-6 text-xs text-[var(--text-muted)]">
        {t("commentsSoon")}{" "}
        <Link href="/forum" className="text-[var(--link)] hover:underline">
          {t("forumCta")}
        </Link>
      </p>
    </article>
  );
}
