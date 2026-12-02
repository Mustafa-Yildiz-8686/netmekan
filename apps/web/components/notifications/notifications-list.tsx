"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { NotificationListResponse, NotificationView } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";

const TYPE_LABEL: Record<string, string> = {
  reply: "newReply",
  quote: "newQuote",
  mention: "newMention",
  reaction: "newReaction",
  follow: "newFollow",
  watched_thread: "watchedThread",
  watched_board: "watchedBoard",
  mod: "mod",
  system: "system",
};

function hrefFor(notification: NotificationView): string {
  const data = notification.data ?? {};
  if (notification.type === "follow" && notification.actor) {
    return `/u/${notification.actor.username}`;
  }
  const threadPublicId = typeof data.threadPublicId === "string" ? data.threadPublicId : null;
  if (threadPublicId) {
    const postNumber = typeof data.postNumber === "number" ? `#p${data.postNumber}` : "";
    return `/forum/t/${threadPublicId}${postNumber}`;
  }
  return "/notifications";
}

export function NotificationsList() {
  const t = useTranslations("Notifications");
  const locale = useLocale();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [items, setItems] = useState<NotificationView[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (nextFilter: "all" | "unread", nextCursor: string | null, append: boolean) => {
      setLoading(true);
      const params = new URLSearchParams({ filter: nextFilter, limit: "20" });
      if (nextCursor) params.set("cursor", nextCursor);
      const result = await apiGet<NotificationListResponse>(`/notifications?${params.toString()}`);
      setLoading(false);
      if (!result.ok) return;
      setItems((current) => (append ? [...current, ...result.data.items] : result.data.items));
      setCursor(result.data.nextCursor);
      setUnread(result.data.unreadCount);
    },
    [],
  );

  useEffect(() => {
    void load(filter, null, false);
  }, [filter, load]);

  async function markAll() {
    const result = await apiPost<{ count: number }>("/notifications/read", { all: true }, true);
    if (result.ok) {
      setUnread(0);
      setItems((current) => current.map((item) => ({ ...item, readAt: new Date().toISOString() })));
    }
  }

  const dateFormatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="mx-auto max-w-3xl py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">{t("title")}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{t("description")}</p>
        </div>
        <Link href="/me/notifications" className="text-sm text-[var(--link)] hover:underline">
          {t("preferencesTitle")}
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={filter === "all" ? "primary" : "secondary"}
          onClick={() => setFilter("all")}
        >
          {t("all")}
        </Button>
        <Button
          size="sm"
          variant={filter === "unread" ? "primary" : "secondary"}
          onClick={() => setFilter("unread")}
        >
          {t("unread")} {unread > 0 ? `(${unread})` : ""}
        </Button>
        {unread > 0 ? (
          <Button size="sm" variant="link" onClick={markAll}>
            {t("markAll")}
          </Button>
        ) : null}
      </div>

      <ul className="mt-4 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {items.length === 0 && !loading ? (
          <li className="p-6 text-sm text-[var(--text-muted)]">{t("empty")}</li>
        ) : null}
        {items.map((notification) => {
          const data = notification.data ?? {};
          const name = notification.actor?.displayName ?? "";
          const key = TYPE_LABEL[notification.type] ?? "system";
          return (
            <li key={notification.id}>
              <Link
                href={hrefFor(notification)}
                className={`block px-4 py-3 hover:bg-[var(--surface-2)] ${
                  notification.readAt ? "" : "bg-[var(--primary)]/5"
                }`}
              >
                <span className="block text-sm font-medium">
                  {["watchedThread", "watchedBoard", "mod", "system"].includes(key)
                    ? t(key)
                    : t(key, { name })}
                </span>
                {typeof data.title === "string" ? (
                  <span className="mt-0.5 block text-sm text-[var(--text-muted)]">
                    {data.title}
                  </span>
                ) : null}
                <span className="mt-1 block text-xs text-[var(--text-muted)]">
                  {dateFormatter.format(new Date(notification.createdAt))}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {cursor ? (
        <div className="mt-4">
          <Button
            variant="secondary"
            disabled={loading}
            onClick={() => void load(filter, cursor, true)}
          >
            {t("viewAll")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
