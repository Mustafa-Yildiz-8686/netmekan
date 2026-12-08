"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { NewsSourceView } from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

export function AdminNews() {
  const t = useTranslations("Admin");
  const [sources, setSources] = useState<NewsSourceView[]>([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const result = await apiGet<NewsSourceView[]>("/admin/news/sources");
    if (result.ok) setSources(result.data);
    else setError(result.error.message);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await apiPost(
      "/admin/news/sources",
      { name, url, category: category || undefined, lang: "tr" },
      true,
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setName("");
    setUrl("");
    setCategory("");
    await load();
  }

  async function fetchNow(id: string) {
    setBusy(true);
    const result = await apiPost<{ inserted: number }>(`/admin/news/sources/${id}/fetch`, {}, true);
    setBusy(false);
    if (!result.ok) setError(result.error.message);
    else await load();
  }

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-black tracking-tight">{t("newsTitle")}</h1>
      <form
        onSubmit={add}
        className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2"
      >
        <Input
          label={t("sourceName")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Input label="RSS" value={url} onChange={(e) => setUrl(e.target.value)} required />
        <Input
          label={t("category")}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        />
        <div className="flex items-end">
          <Button type="submit" disabled={busy}>
            {t("addSource")}
          </Button>
        </div>
        {error ? <p className="text-xs text-[var(--danger)] sm:col-span-2">{error}</p> : null}
      </form>

      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {sources.map((source) => (
          <li key={source.id} className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{source.name}</p>
              <p className="truncate text-xs text-[var(--text-muted)]">{source.url}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {source.lastFetchedAt
                  ? new Date(source.lastFetchedAt).toLocaleString()
                  : t("neverFetched")}
                {source.errorCount > 0 ? ` · ${source.errorCount} ${t("errors")}` : ""}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => fetchNow(source.id)}
            >
              {t("fetchNow")}
            </Button>
          </li>
        ))}
        {sources.length === 0 ? (
          <li className="p-4 text-sm text-[var(--text-muted)]">{t("noSources")}</li>
        ) : null}
      </ul>
    </section>
  );
}
