"use client";

import Image from "next/image";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { MemberListResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/auth-client";

export function MembersDirectory() {
  const t = useTranslations("Members");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [items, setItems] = useState<MemberListResponse["items"]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (q: string, nextCursor: string | null, append: boolean) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (nextCursor) params.set("cursor", nextCursor);
    const result = await apiGet<MemberListResponse>(`/members?${params.toString()}`);
    if (result.ok) {
      setItems((current) => (append ? [...current, ...result.data.items] : result.data.items));
      setCursor(result.data.nextCursor);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load("", null, false);
  }, [load]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActiveQuery(query.trim());
    void load(query.trim(), null, false);
  }

  const dateFormatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
  });

  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="text-2xl font-black tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>

      <form onSubmit={search} className="mt-6 flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <Input
            label={t("search")}
            name="q"
            type="search"
            placeholder={t("searchPlaceholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary">
          {t("search")}
        </Button>
      </form>

      <div className="mt-6 space-y-3">
        {items.map((member) => (
          <Link
            key={member.id}
            href={`/u/${member.username}`}
            className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3 hover:bg-[var(--surface-2)]"
          >
            <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--surface-2)] text-sm font-bold text-[var(--text-muted)]">
              {member.avatarUrl ? (
                <Image
                  src={member.avatarUrl}
                  alt=""
                  width={64}
                  height={64}
                  unoptimized
                  className="size-full object-cover"
                />
              ) : (
                member.displayName.slice(0, 2).toLocaleUpperCase("tr-TR")
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{member.displayName}</span>
              <span className="block truncate text-xs text-[var(--text-muted)]">
                @{member.username} · TL{member.trustLevel} · {member.reputation}{" "}
                {t("joined").toLocaleLowerCase("tr-TR")}:{" "}
                {dateFormatter.format(new Date(member.createdAt))}
              </span>
            </span>
          </Link>
        ))}

        {items.length === 0 && !loading ? (
          <p className="rounded-[var(--radius-md)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-muted)]">
            {activeQuery ? t("empty") : t("description")}
          </p>
        ) : null}
      </div>

      {cursor ? (
        <div className="mt-4">
          <Button
            variant="secondary"
            disabled={loading}
            onClick={() => void load(activeQuery, cursor, true)}
          >
            {t("loadMore")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
