"use client";

import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type {
  NotificationListResponse,
  NotificationView,
  UnreadCountResponse,
} from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";
import { useRealtime } from "@/components/realtime-provider";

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

function notificationHref(notification: NotificationView): string {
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

export function NotificationBell() {
  const t = useTranslations("Notifications");
  const { socket } = useRealtime();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationView[]>([]);
  const [authenticated, setAuthenticated] = useState(true);

  useEffect(() => {
    apiGet<UnreadCountResponse>("/notifications/unread-count").then((result) => {
      if (result.ok) {
        setCount(result.data.count);
        setAuthenticated(true);
      } else if (result.error.status === 401) {
        setAuthenticated(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (payload: { notification?: NotificationView; unreadCount?: number }) => {
      if (payload.unreadCount !== undefined) setCount(payload.unreadCount);
      if (payload.notification)
        setItems((current) => [payload.notification!, ...current].slice(0, 5));
    };
    const onRead = (payload: { count?: number }) => {
      if (payload.count !== undefined) setCount(payload.count);
    };
    socket.on("notif:new", onNew);
    socket.on("notif:read", onRead);
    return () => {
      socket.off("notif:new", onNew);
      socket.off("notif:read", onRead);
    };
  }, [socket]);

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      const result = await apiGet<NotificationListResponse>("/notifications?limit=5");
      if (result.ok) {
        setItems(result.data.items);
        setCount(result.data.unreadCount);
      }
    }
  }

  async function markAll() {
    const result = await apiPost<{ count: number }>("/notifications/read", { all: true }, true);
    if (result.ok) {
      setCount(0);
      setItems((current) => current.map((item) => ({ ...item, readAt: new Date().toISOString() })));
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!authenticated) return null;

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("title")}
        aria-expanded={open}
        aria-controls="notification-menu"
        title={t("title")}
        onClick={toggle}
        className="relative"
      >
        <Bell aria-hidden="true" className="size-4" />
        {count > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-[var(--danger)] px-1 text-[10px] font-bold leading-4 text-[var(--danger-contrast)]">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </Button>

      {open ? (
        <>
          <button
            type="button"
            aria-label={t("title")}
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            id="notification-menu"
            className="absolute right-0 z-50 mt-2 w-80 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow-2)]"
          >
            <div className="flex items-center justify-between px-2 py-1">
              <p className="text-sm font-semibold">{t("title")}</p>
              {count > 0 ? (
                <Button variant="link" size="sm" onClick={markAll}>
                  {t("markAll")}
                </Button>
              ) : null}
            </div>
            <ul className="max-h-80 overflow-y-auto">
              {items.length === 0 ? (
                <li className="px-2 py-4 text-sm text-[var(--text-muted)]">{t("empty")}</li>
              ) : (
                items.map((notification) => {
                  const data = notification.data ?? {};
                  const name = notification.actor?.displayName ?? "";
                  const key = TYPE_LABEL[notification.type] ?? "system";
                  return (
                    <li key={notification.id}>
                      <Link
                        href={notificationHref(notification)}
                        onClick={() => setOpen(false)}
                        className={`block rounded-[var(--radius-md)] px-2 py-2 text-sm hover:bg-[var(--surface-2)] ${
                          notification.readAt ? "" : "bg-[var(--primary)]/5"
                        }`}
                      >
                        <span className="block">
                          {key === "watchedThread" ||
                          key === "watchedBoard" ||
                          key === "mod" ||
                          key === "system"
                            ? t(key)
                            : t(key, { name })}
                        </span>
                        {typeof data.title === "string" ? (
                          <span className="mt-0.5 block truncate text-xs text-[var(--text-muted)]">
                            {data.title}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })
              )}
            </ul>
            <div className="border-t border-[var(--border)] px-2 pt-2">
              <Link
                href="/notifications"
                onClick={() => setOpen(false)}
                className="text-sm text-[var(--link)] hover:underline"
              >
                {t("viewAll")}
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
