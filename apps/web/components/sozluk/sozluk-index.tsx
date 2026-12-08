"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input, Textarea } from "@netmekan/ui";
import type {
  SozlukAutocompleteResponse,
  SozlukListResponse,
  SozlukTopicDetail,
  SozlukTopicSummary,
} from "@netmekan/contracts";
import { Link, useRouter } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";

const LISTS = ["gundem", "bugun", "debe", "random"] as const;

export function SozlukIndex() {
  const t = useTranslations("Sozluk");
  const locale = useLocale();
  const router = useRouter();
  const [list, setList] = useState<(typeof LISTS)[number]>("gundem");
  const [items, setItems] = useState<SozlukTopicSummary[]>([]);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SozlukTopicSummary[]>([]);
  const [title, setTitle] = useState("");
  const [firstEntry, setFirstEntry] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (which: string) => {
    const result = await apiGet<SozlukListResponse>(`/sozluk/topics?list=${which}&limit=30`);
    if (result.ok) setItems(result.data.items);
  }, []);

  useEffect(() => {
    void load(list);
  }, [list, load]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      apiGet<SozlukAutocompleteResponse>(
        `/sozluk/autocomplete?q=${encodeURIComponent(query)}`,
      ).then((result) => {
        if (result.ok) setSuggestions(result.data.items);
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await apiPost<SozlukTopicDetail>("/sozluk/topics", { title, firstEntry }, true);
    setBusy(false);
    if (!result.ok) {
      if (result.error.status === 401) {
        router.push("/login");
        return;
      }
      if (result.error.code === "sozluk.topic_exists" && title.trim()) {
        router.push(`/sozluk/b/${encodeURIComponent(query || title)}`);
        return;
      }
      setError(result.error.message);
      return;
    }
    router.push(`/sozluk/b/${result.data.topic.slug}`);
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
        <div className="mt-4 flex flex-wrap gap-2">
          <Input
            label={t("searchLabel")}
            name="sozluk-search"
            placeholder={t("searchPlaceholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <Button
            variant="secondary"
            className="mt-6 h-10"
            onClick={() => router.push(`/sozluk/b/${encodeURIComponent(query)}`)}
            disabled={!query.trim()}
          >
            {t("go")}
          </Button>
        </div>
        {suggestions.length > 0 ? (
          <ul className="mt-2 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)]">
            {suggestions.map((suggestion) => (
              <li key={suggestion.id}>
                <Link
                  href={`/sozluk/b/${suggestion.slug}`}
                  className="flex justify-between px-3 py-2 text-sm hover:bg-[var(--surface-2)]"
                >
                  <span>{suggestion.title}</span>
                  <span className="text-xs text-[var(--text-muted)]">{suggestion.entryCount}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : query.trim().length >= 2 ? (
          <button
            type="button"
            onClick={() => {
              setTitle(query);
              setFormOpen(true);
            }}
            className="mt-2 text-sm text-[var(--link)] hover:underline"
          >
            {t("createSuggestion", { title: query })}
          </button>
        ) : null}
      </header>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {LISTS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setList(key)}
            className={`rounded-full px-3 py-1 text-sm ${
              key === list
                ? "bg-[var(--primary)] text-[var(--primary-contrast)]"
                : "border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
            }`}
          >
            {t(`list_${key}`)}
          </button>
        ))}
        <Button size="sm" className="ml-auto" onClick={() => setFormOpen((open) => !open)}>
          {t("newTopic")}
        </Button>
      </div>

      {formOpen ? (
        <form
          onSubmit={create}
          className="mt-4 space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <Input
            label={t("topicTitle")}
            name="topic-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={80}
          />
          <Textarea
            label={t("firstEntry")}
            name="first-entry"
            rows={4}
            value={firstEntry}
            onChange={(event) => setFirstEntry(event.target.value)}
            required
          />
          {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
          <Button type="submit" disabled={busy}>
            {t("create")}
          </Button>
        </form>
      ) : null}

      <ul className="mt-6 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {items.map((topic) => (
          <li key={topic.id}>
            <Link
              href={`/sozluk/b/${topic.slug}`}
              className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--surface-2)]"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{topic.title}</span>
                {topic.lastEntryAt ? (
                  <span className="text-xs text-[var(--text-muted)]">
                    {formatter.format(new Date(topic.lastEntryAt))}
                  </span>
                ) : null}
              </span>
              <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--text-muted)]">
                {topic.entryCount}
              </span>
            </Link>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="p-4 text-sm text-[var(--text-muted)]">{t("empty")}</li>
        ) : null}
      </ul>
    </div>
  );
}
