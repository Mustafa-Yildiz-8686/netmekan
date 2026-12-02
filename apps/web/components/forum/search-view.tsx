"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { SearchResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/auth-client";

type SearchType = "threads" | "posts" | "users";

export function SearchView({ initialQuery = "" }: { initialQuery?: string }) {
  const t = useTranslations("Forum");
  const locale = useLocale();
  const [query, setQuery] = useState(initialQuery);
  const [type, setType] = useState<SearchType>("threads");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (q: string, searchType: SearchType, cursor?: string, append = false) => {
      if (!q.trim()) return;
      setLoading(true);
      const params = new URLSearchParams({ q, type: searchType });
      if (cursor) params.set("cursor", cursor);
      const result = await apiGet<SearchResponse>(
        `/search?${params.toString().replaceAll("+", "%20")}`,
      );
      setLoading(false);
      if (!result.ok) return;
      setData((current) =>
        append && current
          ? {
              ...result.data,
              threads: [...current.threads, ...result.data.threads],
              posts: [...current.posts, ...result.data.posts],
              users: [...current.users, ...result.data.users],
            }
          : result.data,
      );
    },
    [],
  );

  useEffect(() => {
    if (initialQuery) void load(initialQuery, "threads");
  }, [initialQuery, load]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setData(null);
    void load(query, type);
  }

  function changeType(next: SearchType) {
    setType(next);
    setData(null);
    void load(query, next);
  }

  const dateFormatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
  });

  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="text-2xl font-black tracking-tight">{t("searchTitle")}</h1>
      <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-2">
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
        <Button type="submit" disabled={loading}>
          {t("search")}
        </Button>
      </form>

      <div className="mt-4 flex gap-2">
        {(["threads", "posts", "users"] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant={type === value ? "primary" : "secondary"}
            onClick={() => changeType(value)}
          >
            {value === "threads"
              ? t("threadsTab")
              : value === "posts"
                ? t("postsTab")
                : t("usersTab")}
          </Button>
        ))}
      </div>

      <div className="mt-5 space-y-3">
        {data?.threads.map((thread) => (
          <Link
            key={thread.id}
            href={`/forum/t/${thread.publicId}`}
            className="block rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 hover:bg-[var(--surface-2)]"
          >
            <h2
              className="font-semibold [&_mark]:bg-[var(--warning)]/30"
              dangerouslySetInnerHTML={{ __html: thread.headline }}
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {thread.board.name} · {thread.author.displayName} ·{" "}
              {dateFormatter.format(new Date(thread.createdAt))} · {thread.replyCount}{" "}
              {t("replies")}
            </p>
          </Link>
        ))}

        {data?.posts.map((post) => (
          <Link
            key={post.postId}
            href={`/forum/t/${post.threadPublicId}#p${post.postNumber}`}
            className="block rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 hover:bg-[var(--surface-2)]"
          >
            <p className="text-xs text-[var(--text-muted)]">{post.threadTitle}</p>
            <p
              className="mt-1 text-sm [&_mark]:bg-[var(--warning)]/30"
              dangerouslySetInnerHTML={{ __html: post.headline }}
            />
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {post.author.displayName} · {dateFormatter.format(new Date(post.createdAt))}
            </p>
          </Link>
        ))}

        {data?.users.map((user) => (
          <Link
            key={user.id}
            href={`/u/${user.username}`}
            className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 hover:bg-[var(--surface-2)]"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-[var(--surface-2)] text-sm font-bold text-[var(--text-muted)]">
              {user.displayName.slice(0, 2).toLocaleUpperCase("tr-TR")}
            </span>
            <span>
              <span className="block font-semibold">{user.displayName}</span>
              <span className="block text-xs text-[var(--text-muted)]">
                @{user.username} · TL{user.trustLevel} · {user.reputation}
              </span>
            </span>
          </Link>
        ))}

        {data && data.threads.length === 0 && data.posts.length === 0 && data.users.length === 0 ? (
          <p className="rounded-[var(--radius-md)] bg-[var(--surface-2)] p-4 text-sm text-[var(--text-muted)]">
            {t("noResults")}
          </p>
        ) : null}
      </div>

      {data?.nextCursor ? (
        <div className="mt-4">
          <Button
            variant="secondary"
            disabled={loading}
            onClick={() => void load(query, type, data.nextCursor ?? undefined, true)}
          >
            {t("loadMore")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
