"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button, Textarea } from "@netmekan/ui";
import type { ChatListResponse, ChatMessageView, ChatMessagesResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";
import { useRealtime } from "@/components/realtime-provider";

export function ChatView() {
  const t = useTranslations("Chat");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const { socket } = useRealtime();
  const [conversations, setConversations] = useState<ChatListResponse["items"]>([]);
  const [activeId, setActiveId] = useState<string | null>(searchParams.get("c"));
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiGet<ChatListResponse>("/chat/conversations").then((result) => {
      if (result.ok) {
        setConversations(result.data.items);
        setActiveId((current) => current ?? result.data.items[0]?.id ?? null);
      } else if (result.error.status === 401) setUnauthenticated(true);
    });
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    const result = await apiGet<ChatMessagesResponse>(
      `/chat/conversations/${conversationId}/messages`,
    );
    if (result.ok) setMessages(result.data.items);
    await apiPost(`/chat/conversations/${conversationId}/read`, {}, true);
  }, []);

  useEffect(() => {
    if (!activeId) return;
    void loadMessages(activeId);
    socket?.emit("chat:join", { conversationId: activeId });
    return () => {
      socket?.emit("chat:leave", { conversationId: activeId });
      return;
    };
  }, [activeId, loadMessages, socket]);

  useEffect(() => {
    if (!socket) return;
    const onMessage = (message: ChatMessageView) => {
      if (message.conversationId !== activeId) return;
      setMessages((current) =>
        current.some((item) => item.id === message.id) ? current : [...current, message],
      );
    };
    socket.on("chat:message", onMessage);
    return () => {
      socket.off("chat:message", onMessage);
    };
  }, [socket, activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send() {
    if (!activeId || !body.trim()) return;
    setError(null);
    const text = body;
    setBody("");
    const result = await apiPost<ChatMessageView>(
      `/chat/conversations/${activeId}/messages`,
      { bodyMd: text, clientMsgId: `${Date.now()}-${Math.random().toString(36).slice(2)}` },
      true,
    );
    if (!result.ok) {
      setBody(text);
      setError(result.error.status === 401 ? t("login") : t("error"));
      return;
    }
    setMessages((current) =>
      current.some((item) => item.id === result.data.id) ? current : [...current, result.data],
    );
  }

  const active = conversations.find((conversation) => conversation.id === activeId);
  const formatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    timeStyle: "short",
  });

  if (unauthenticated) {
    return (
      <div className="mx-auto max-w-md py-16 text-sm">
        <Link href="/login" className="text-[var(--link)] hover:underline">
          {t("login")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-4 py-6 lg:grid-cols-[16rem_1fr]">
      <aside className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-2">
        <div className="flex items-center justify-between px-2 py-1">
          <h1 className="text-sm font-bold">{t("title")}</h1>
          <Link href="/chat/rooms" className="text-xs text-[var(--link)] hover:underline">
            {t("rooms")}
          </Link>
        </div>
        <ul className="mt-2 space-y-1">
          {conversations.map((conversation) => (
            <li key={conversation.id}>
              <button
                type="button"
                onClick={() => setActiveId(conversation.id)}
                className={`w-full rounded-[var(--radius-md)] px-2 py-2 text-left text-sm ${
                  conversation.id === activeId
                    ? "bg-[var(--primary)]/10 text-[var(--text)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="truncate font-medium">{conversation.title}</span>
                  {conversation.unreadCount > 0 ? (
                    <span className="ml-auto rounded-full bg-[var(--primary)] px-1.5 text-[10px] text-[var(--primary-contrast)]">
                      {conversation.unreadCount}
                    </span>
                  ) : null}
                </span>
                {conversation.lastMessage ? (
                  <span className="mt-0.5 block truncate text-xs text-[var(--text-muted)]">
                    {conversation.lastMessage}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
          {conversations.length === 0 ? (
            <li className="px-2 py-4 text-xs text-[var(--text-muted)]">{t("noConversations")}</li>
          ) : null}
        </ul>
      </aside>

      <section className="flex min-h-[60vh] flex-col rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        <header className="border-b border-[var(--border)] px-4 py-3">
          <h2 className="font-semibold">{active?.title ?? t("title")}</h2>
          {active?.topic ? (
            <p className="text-xs text-[var(--text-muted)]">{active.topic}</p>
          ) : null}
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">{t("empty")}</p>
          ) : null}
          {messages.map((message) => (
            <article key={message.id} className="max-w-[85%]">
              <p className="text-xs text-[var(--text-muted)]">
                {message.author.displayName} · {formatter.format(new Date(message.createdAt))}
                {message.editedAt ? " · düzenlendi" : ""}
              </p>
              {message.deleted ? (
                <p className="italic text-[var(--text-muted)]">[silinmiş mesaj]</p>
              ) : (
                <div
                  className="prose-netmekan mt-1 rounded-[var(--radius-md)] bg-[var(--surface-2)] px-3 py-2 text-sm"
                  dangerouslySetInnerHTML={{ __html: message.bodyHtml }}
                />
              )}
            </article>
          ))}
          <div ref={bottomRef} />
        </div>
        <div className="border-t border-[var(--border)] p-3">
          {error ? <p className="mb-2 text-xs text-[var(--danger)]">{error}</p> : null}
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Textarea
                label={t("messagePlaceholder")}
                name="chat-message"
                rows={2}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
              />
            </div>
            <Button onClick={send} disabled={!body.trim()}>
              {t("send")}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
