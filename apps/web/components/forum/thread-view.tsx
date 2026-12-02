"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Textarea } from "@netmekan/ui";
import type { PollView, PostView, ReactionKind, ThreadDetailResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/auth-client";
import { useRealtime } from "@/components/realtime-provider";
import { ReportButton } from "@/components/moderation/report-button";

const REACTIONS: Array<{ kind: ReactionKind; emoji: string; key: string }> = [
  { kind: "like", emoji: "❤️", key: "reactLike" },
  { kind: "thanks", emoji: "🙏", key: "reactThanks" },
  { kind: "funny", emoji: "😂", key: "reactFunny" },
  { kind: "informative", emoji: "💡", key: "reactInformative" },
  { kind: "disagree", emoji: "🤔", key: "reactDisagree" },
];

export function ThreadView({
  publicId,
  initial,
}: {
  publicId: string;
  initial?: ThreadDetailResponse | null;
}) {
  const t = useTranslations("Forum");
  const tAuth = useTranslations("Auth");
  const locale = useLocale();
  const [detail, setDetail] = useState<ThreadDetailResponse | null>(initial ?? null);
  const [page, setPage] = useState(initial?.page ?? 1);
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [held, setHeld] = useState(false);
  const [pollSelection, setPollSelection] = useState<string[]>([]);
  const [poll, setPoll] = useState<PollView | null>(initial?.poll ?? null);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [newReplies, setNewReplies] = useState(0);
  const { socket } = useRealtime();
  const replyRef = useRef<HTMLTextAreaElement>(null);

  const load = useCallback(async () => {
    const result = await apiGet<ThreadDetailResponse>(
      `/forum/threads/${encodeURIComponent(publicId)}?page=${page}&locale=${locale}`,
    );
    if (result.ok) {
      setDetail(result.data);
      setPoll(result.data.poll);
      setUnauthenticated(false);
    } else if (result.error.status === 401) {
      setUnauthenticated(true);
    } else if (result.error.status === 404) {
      setError(t("noThreads"));
    }
  }, [publicId, page, locale, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    socket.emit("thread:join", { threadId: publicId });
    const onPost = (payload: { publicId?: string; postNumber?: number }) => {
      if (payload.publicId !== publicId) return;
      setNewReplies((count) => count + 1);
    };
    socket.on("thread:post", onPost);
    return () => {
      socket.off("thread:post", onPost);
      socket.emit("thread:leave", { threadId: publicId });
    };
  }, [socket, publicId]);

  async function react(post: PostView, kind: ReactionKind) {
    const existing = post.reactions.find((reaction) => reaction.kind === kind);
    const result = existing?.reacted
      ? await apiDelete(`/reactions`, { targetType: "post", targetId: post.id, kind })
      : await apiPost(`/reactions`, { targetType: "post", targetId: post.id, kind }, true);
    if (result.ok) await load();
  }

  async function bookmarkPost(post: PostView) {
    const result = post.isBookmarked
      ? await apiDelete("/bookmarks", { targetType: "post", targetId: post.id })
      : await apiPost("/bookmarks", { targetType: "post", targetId: post.id }, true);
    if (result.ok) await load();
  }

  async function bookmarkThread() {
    if (!detail) return;
    const result = detail.isBookmarked
      ? await apiDelete("/bookmarks", { targetType: "thread", targetId: detail.thread.id })
      : await apiPost("/bookmarks", { targetType: "thread", targetId: detail.thread.id }, true);
    if (result.ok) await load();
  }

  async function toggleSubscription() {
    if (!detail) return;
    const level = detail.subscription === "watching" ? "normal" : "watching";
    const result = await apiPut(`/forum/threads/${detail.thread.publicId}/subscription`, { level });
    if (result.ok) await load();
  }

  async function submitReply() {
    setError(null);
    setPending(true);
    const result = await apiPost<{ held: boolean }>(
      `/forum/threads/${encodeURIComponent(publicId)}/posts`,
      { bodyMd: body },
      true,
    );
    setPending(false);
    if (!result.ok) {
      if (result.error.status === 401) setUnauthenticated(true);
      setError(result.error.message || tAuth("genericError"));
      return;
    }
    setHeld(result.data.held);
    setBody("");
    setPreview(null);
    if (detail && (detail.thread.replyCount + 2) % 20 === 1) {
      setPage(detail.pageCount + 1);
    } else {
      await load();
    }
  }

  async function vote() {
    if (!poll || pollSelection.length === 0) return;
    setPending(true);
    const result = await apiPost<PollView>(
      `/polls/${poll.id}/vote`,
      {
        optionIds: pollSelection,
      },
      true,
    );
    setPending(false);
    if (result.ok) {
      setPoll(result.data);
      setPollSelection([]);
    }
  }

  async function moderate(action: string) {
    if (!detail) return;
    const result = await apiPost(
      `/forum/threads/${detail.thread.publicId}/moderation`,
      { action },
      true,
    );
    if (result.ok) await load();
  }

  function quote(post: PostView) {
    const quoted = post.bodyMd
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n");
    setBody(`> **${post.author.displayName}** (#${post.postNumber}):\n${quoted}\n\n`);
    replyRef.current?.focus();
  }

  const dateFormatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  if (!detail) {
    return (
      <p className="py-10 text-sm text-[var(--text-muted)]">{error ?? t("indexDescription")}</p>
    );
  }

  return (
    <div className="mx-auto max-w-4xl py-8">
      <div className="border-b border-[var(--border)] pb-4">
        <p className="text-xs text-[var(--text-muted)]">
          <Link href="/forum" className="hover:underline">
            {t("indexTitle")}
          </Link>{" "}
          /{" "}
          <Link href={`/forum/b/${detail.thread.board.slug}`} className="hover:underline">
            {detail.thread.board.name}
          </Link>
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {detail.thread.isPinned ? (
            <span className="rounded-full bg-[var(--primary)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--primary)]">
              {t("pinned")}
            </span>
          ) : null}
          {detail.thread.status === "locked" ? (
            <span className="rounded-full bg-[var(--danger)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--danger)]">
              {t("locked")}
            </span>
          ) : null}
          <h1 className="text-2xl font-black tracking-tight">{detail.thread.title}</h1>
        </div>
        {detail.thread.isHeld ? (
          <p className="mt-2 rounded-[var(--radius-md)] bg-[var(--warning)]/10 p-3 text-sm">
            {t("heldNotice")}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
          <span>{detail.thread.author.displayName}</span>
          <span>{dateFormatter.format(new Date(detail.thread.createdAt))}</span>
          <span>
            {detail.thread.replyCount} {t("replies")} · {detail.thread.viewCount} {t("views")}
          </span>
          <Button size="sm" variant="ghost" onClick={bookmarkThread}>
            {detail.isBookmarked ? t("unbookmark") : t("bookmark")}
          </Button>
          <Button size="sm" variant="ghost" onClick={toggleSubscription}>
            {detail.subscription === "watching" ? t("subscriptionWatching") : t("subscribe")}
          </Button>
        </div>
        {detail.canModerate ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => moderate(detail.thread.status === "locked" ? "unlock" : "lock")}
            >
              {detail.thread.status === "locked" ? t("unlock") : t("lock")}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => moderate(detail.thread.isPinned ? "unpin" : "pin")}
            >
              {detail.thread.isPinned ? t("unpin") : t("pin")}
            </Button>
            <Button size="sm" variant="danger" onClick={() => moderate("delete")}>
              {t("delete")}
            </Button>
          </div>
        ) : null}
      </div>

      {poll ? (
        <section className="mt-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="font-semibold">{poll.question}</h2>
          <ul className="mt-3 space-y-2">
            {poll.options.map((option) => (
              <li key={option.id}>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type={poll.isMultiple ? "checkbox" : "radio"}
                    name={`poll-${poll.id}`}
                    checked={pollSelection.includes(option.id)}
                    disabled={!poll.canVote}
                    onChange={(event) =>
                      setPollSelection((current) =>
                        poll.isMultiple
                          ? event.target.checked
                            ? [...current, option.id]
                            : current.filter((id) => id !== option.id)
                          : [option.id],
                      )
                    }
                  />
                  <span className="flex-1">{option.label}</span>
                  {poll.hasVoted ? (
                    <span className="text-xs text-[var(--text-muted)]">
                      {option.voteCount} · {option.percentage}%
                    </span>
                  ) : null}
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center gap-3">
            <Button
              size="sm"
              onClick={vote}
              disabled={!poll.canVote || pending || pollSelection.length === 0}
            >
              {poll.hasVoted ? t("voted") : t("vote")}
            </Button>
            <span className="text-xs text-[var(--text-muted)]">{poll.totalVotes} oy</span>
            {poll.closesAt ? (
              <span className="text-xs text-[var(--text-muted)]">
                {t("closed")}: {dateFormatter.format(new Date(poll.closesAt))}
              </span>
            ) : null}
          </div>
        </section>
      ) : null}

      {newReplies > 0 ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] bg-[var(--primary)]/10 p-3 text-sm">
          <span>{t("newReplies", { count: newReplies })}</span>
          <Button
            size="sm"
            onClick={() => {
              setNewReplies(0);
              if (detail) {
                const lastPage = Math.max(1, Math.ceil((detail.thread.replyCount + 1) / 20));
                setPage(lastPage);
              }
              void load();
            }}
          >
            {t("showNew")}
          </Button>
        </div>
      ) : null}

      <div className="mt-6 space-y-4">
        {detail.posts.map((post) => (
          <article
            key={post.id}
            id={`p${post.postNumber}`}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]"
          >
            <header className="flex flex-wrap items-center gap-3 border-b border-[var(--border)] px-4 py-3 text-xs text-[var(--text-muted)]">
              <Link
                href={`/u/${post.author.username}`}
                className="font-semibold text-[var(--text)] hover:underline"
              >
                {post.author.displayName}
              </Link>
              <span>TL{post.author.trustLevel}</span>
              <span>{dateFormatter.format(new Date(post.createdAt))}</span>
              {post.editedAt ? <span>· {t("edited")}</span> : null}
              <a href={`#p${post.postNumber}`} className="ml-auto">
                #{post.postNumber}
              </a>
            </header>
            <div className="px-4 py-4">
              {post.deleted ? (
                <p className="italic text-[var(--text-muted)]">{t("deletedPost")}</p>
              ) : (
                <div
                  className="prose-netmekan text-sm leading-6"
                  dangerouslySetInnerHTML={{ __html: post.bodyHtml }}
                />
              )}
              {!post.deleted ? (
                <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-[var(--border)] pt-3">
                  {REACTIONS.map((reaction) => {
                    const value = post.reactions.find((item) => item.kind === reaction.kind);
                    return (
                      <Button
                        key={reaction.kind}
                        size="sm"
                        variant={value?.reacted ? "primary" : "ghost"}
                        title={t(reaction.key)}
                        onClick={() => react(post, reaction.kind)}
                      >
                        <span aria-hidden="true">{reaction.emoji}</span>
                        <span className="sr-only">{t(reaction.key)}</span>
                        {value?.count ? <span>{value.count}</span> : null}
                      </Button>
                    );
                  })}
                  <Button size="sm" variant="ghost" onClick={() => bookmarkPost(post)}>
                    {post.isBookmarked ? t("unbookmark") : t("bookmark")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => quote(post)}>
                    {t("quote")}
                  </Button>
                  <ReportButton targetType="post" targetId={post.id} />
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      {detail.pageCount > 1 ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
          >
            {t("previous")}
          </Button>
          <span className="text-sm text-[var(--text-muted)]">
            {detail.page} / {detail.pageCount}
          </span>
          <Button
            variant="secondary"
            disabled={page >= detail.pageCount}
            onClick={() => setPage((value) => value + 1)}
          >
            {t("next")}
          </Button>
        </div>
      ) : null}

      <section className="mt-8 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
        {unauthenticated || detail.thread.status !== "open" ? (
          <p className="text-sm text-[var(--text-muted)]">
            {unauthenticated ? (
              <Link href="/login" className="text-[var(--link)] hover:underline">
                {t("loginToReply")}
              </Link>
            ) : (
              t("locked")
            )}
          </p>
        ) : (
          <>
            <h2 className="text-sm font-semibold">{t("reply")}</h2>
            {error ? (
              <p
                role="alert"
                className="mt-2 rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
              >
                {error}
              </p>
            ) : null}
            {held ? (
              <p className="mt-2 rounded-[var(--radius-md)] bg-[var(--warning)]/10 p-3 text-sm">
                {t("heldNotice")}
              </p>
            ) : null}
            <div className="mt-2">
              <Textarea
                ref={replyRef}
                label={t("reply")}
                name="reply"
                rows={6}
                placeholder={t("replyPlaceholder")}
                value={body}
                onChange={(event) => setBody(event.target.value)}
              />
            </div>
            {preview ? (
              <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--border)] p-3">
                <div className="prose-netmekan" dangerouslySetInnerHTML={{ __html: preview }} />
              </div>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={submitReply} disabled={pending || !body.trim()}>
                {pending ? t("posting") : t("postReply")}
              </Button>
              <Button
                variant="secondary"
                onClick={async () => {
                  const result = await apiPost<{ html: string }>(
                    "/forum/preview",
                    { bodyMd: body },
                    true,
                  );
                  if (result.ok) setPreview(result.data.html);
                }}
                disabled={!body.trim()}
              >
                {t("preview")}
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
