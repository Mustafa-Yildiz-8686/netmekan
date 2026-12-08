"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Textarea } from "@netmekan/ui";
import type { KnowledgePanel, SozlukEntryView, SozlukTopicDetail } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";

export function SozlukTopic({ slug }: { slug: string }) {
  const t = useTranslations("Sozluk");
  const locale = useLocale();
  const [detail, setDetail] = useState<SozlukTopicDetail | null>(null);
  const [panel, setPanel] = useState<KnowledgePanel | null>(null);
  const [sort, setSort] = useState<"oldest" | "newest" | "best">("oldest");
  const [page, setPage] = useState(1);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const result = await apiGet<SozlukTopicDetail>(
      `/sozluk/topics/${encodeURIComponent(slug)}?page=${page}&sort=${sort}`,
    );
    if (result.ok) {
      setDetail(result.data);
      if (page === 1) {
        apiGet<KnowledgePanel>(
          `/knowledge/panel?topicId=${result.data.topic.publicId}&title=${encodeURIComponent(
            result.data.topic.title,
          )}`,
        ).then((panelResult) => {
          if (panelResult.ok) setPanel(panelResult.data);
        });
      }
    } else {
      setError(result.error.message);
    }
  }, [slug, page, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  async function addEntry(event: React.FormEvent) {
    event.preventDefault();
    if (!detail) return;
    setBusy(true);
    setError(null);
    const result = await apiPost<SozlukEntryView>(
      `/sozluk/topics/${detail.topic.slug}/entries`,
      { bodyMd: body },
      true,
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.status === 401 ? t("loginToWrite") : result.error.message);
      return;
    }
    setBody("");
    setSort("newest");
    setPage(1);
    await load();
  }

  async function favorite(entry: SozlukEntryView) {
    const result = await apiPost<{ favorited: boolean; count: number }>(
      `/sozluk/entries/${entry.id}/favorite`,
      {},
      true,
    );
    if (!result.ok) {
      setError(result.error.status === 401 ? t("loginToWrite") : result.error.message);
      return;
    }
    setDetail((current) =>
      current
        ? {
            ...current,
            entries: current.entries.map((item) =>
              item.id === entry.id
                ? {
                    ...item,
                    favoriteCount: result.data.count,
                    isFavorited: result.data.favorited,
                  }
                : item,
            ),
          }
        : current,
    );
  }

  async function approve(entry: SozlukEntryView) {
    const result = await apiPost(`/sozluk/entries/${entry.id}/approve`, {}, true);
    if (result.ok) {
      setDetail((current) =>
        current
          ? {
              ...current,
              entries: current.entries.map((item) =>
                item.id === entry.id ? { ...item, isNovice: false } : item,
              ),
            }
          : current,
      );
    }
  }

  async function follow() {
    if (!detail) return;
    const result = await apiPost<{ following: boolean }>(
      `/sozluk/topics/${detail.topic.id}/follow`,
      {},
      true,
    );
    if (result.ok) {
      setDetail({
        ...detail,
        topic: { ...detail.topic, isFollowing: result.data.following },
      });
    }
  }

  const formatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  if (!detail) {
    return <p className="py-10 text-sm text-[var(--text-muted)]">{error ?? t("loading")}</p>;
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 py-8 lg:grid-cols-[1fr_18rem]">
      <div className="min-w-0">
        <header className="border-b border-[var(--border)] pb-4">
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {t("topic")}
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">{detail.topic.title}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {t("entryCount", { count: detail.topic.entryCount })}
          </p>
          <Button
            size="sm"
            variant={detail.topic.isFollowing ? "secondary" : "primary"}
            className="mt-3"
            onClick={follow}
          >
            {detail.topic.isFollowing ? t("unfollow") : t("follow")}
          </Button>
        </header>

        <div className="mt-4 flex flex-wrap gap-2">
          {(["oldest", "newest", "best"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSort(key);
                setPage(1);
              }}
              className={`rounded-full px-3 py-1 text-xs ${
                sort === key
                  ? "bg-[var(--primary)] text-[var(--primary-contrast)]"
                  : "border border-[var(--border)] text-[var(--text-muted)]"
              }`}
            >
              {t(`sort_${key}`)}
            </button>
          ))}
        </div>

        <ol className="mt-4 space-y-5">
          {detail.entries.map((entry) => (
            <li key={entry.id} id={`entry-${entry.entryNumber}`}>
              <article className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Link
                    href={`/u/${entry.author.username}`}
                    className="font-medium text-[var(--link)]"
                  >
                    {entry.author.displayName}
                  </Link>
                  <span>·</span>
                  <span>#{entry.entryNumber}</span>
                  <span>·</span>
                  <time dateTime={entry.createdAt}>
                    {formatter.format(new Date(entry.createdAt))}
                  </time>
                  {entry.editedAt ? <span>({t("edited")})</span> : null}
                  {entry.isNovice ? (
                    <span className="rounded-full bg-[var(--warning)]/15 px-2 py-0.5 text-[10px] text-[var(--warning)]">
                      {t("novice")}
                    </span>
                  ) : null}
                </div>
                <div
                  className="prose-netmekan mt-2 text-sm"
                  dangerouslySetInnerHTML={{ __html: entry.bodyHtml }}
                />
                <div className="mt-3 flex gap-2">
                  <Button
                    size="sm"
                    variant={entry.isFavorited ? "primary" : "secondary"}
                    onClick={() => favorite(entry)}
                  >
                    ⭐ {entry.favoriteCount}
                  </Button>
                  {detail.isModerator && entry.isNovice ? (
                    <Button size="sm" variant="secondary" onClick={() => approve(entry)}>
                      {t("approve")}
                    </Button>
                  ) : null}
                </div>
              </article>
            </li>
          ))}
          {detail.entries.length === 0 ? (
            <li className="text-sm text-[var(--text-muted)]">{t("noEntries")}</li>
          ) : null}
        </ol>

        <div className="mt-4 flex gap-2">
          {page > 1 ? (
            <Button size="sm" variant="secondary" onClick={() => setPage((value) => value - 1)}>
              {t("previous")}
            </Button>
          ) : null}
          {detail.nextPage ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setPage(detail.nextPage ?? page + 1)}
            >
              {t("next")}
            </Button>
          ) : null}
        </div>

        <form
          onSubmit={addEntry}
          className="mt-8 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <Textarea
            label={t("writeEntry")}
            name="sozluk-entry"
            rows={5}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            hint={t("syntaxHint")}
            required
          />
          {error ? <p className="mt-2 text-xs text-[var(--danger)]">{error}</p> : null}
          <Button type="submit" className="mt-3" disabled={busy}>
            {t("send")}
          </Button>
        </form>
      </div>

      <aside className="space-y-3">
        <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-sm font-bold">📖 {t("knowledgeTitle")}</h2>
          {panel?.wikipedia ? (
            <div className="mt-2 space-y-2">
              {panel.wikipedia.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={panel.wikipedia.thumbnailUrl}
                  alt=""
                  className="h-24 w-full rounded-[var(--radius-md)] object-cover"
                />
              ) : null}
              <p className="text-sm font-semibold">{panel.wikipedia.title}</p>
              <p className="text-xs leading-5 text-[var(--text-muted)]">
                {panel.wikipedia.extract}
              </p>
              <a
                href={panel.wikipedia.url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-xs text-[var(--link)] hover:underline"
              >
                {t("wikipediaRead", { lang: panel.wikipedia.lang.toUpperCase() })} ·{" "}
                {panel.wikipedia.licence}
              </a>
            </div>
          ) : (
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {panel ? t("noKnowledge") : t("loading")}
            </p>
          )}
          {panel?.urbanUrl ? (
            <div className="mt-4 border-t border-[var(--border)] pt-3">
              <p className="text-xs font-semibold">🏙 Urban Dictionary</p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">{t("urbanWarning")}</p>
              <a
                href={panel.urbanUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="mt-1 inline-block text-xs text-[var(--link)] hover:underline"
              >
                {t("urbanSearch")}
              </a>
            </div>
          ) : null}
        </section>
        <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 text-xs text-[var(--text-muted)]">
          <p>{t("syntaxHintLong")}</p>
          <Link href="/sozluk" className="mt-2 inline-block text-[var(--link)] hover:underline">
            ← {t("title")}
          </Link>
        </section>
      </aside>
    </div>
  );
}
