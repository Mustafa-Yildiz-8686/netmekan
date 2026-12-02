"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { WordFilter } from "@netmekan/contracts";
import { apiDelete, apiGet, apiPost } from "@/lib/auth-client";

export function WordFilters() {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<WordFilter[]>([]);
  const [pattern, setPattern] = useState("");
  const [action, setAction] = useState<"block" | "flag" | "replace">("block");

  const load = useCallback(async () => {
    const result = await apiGet<WordFilter[]>("/moderation/filters");
    if (result.ok) setItems(result.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create() {
    if (!pattern.trim()) return;
    await apiPost("/moderation/filters", { pattern, action, scope: "global" }, true);
    setPattern("");
    await load();
  }

  async function remove(id: string) {
    await apiDelete(`/moderation/filters/${id}`);
    await load();
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("filtersTitle")}</h1>
      <div className="flex flex-wrap items-end gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3">
        <div className="min-w-52 flex-1">
          <Input
            label={t("pattern")}
            value={pattern}
            onChange={(event) => setPattern(event.target.value)}
          />
        </div>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t("action")}</span>
          <select
            value={action}
            onChange={(event) => setAction(event.target.value as typeof action)}
            className="h-10 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="block">block</option>
            <option value="flag">flag</option>
            <option value="replace">replace</option>
          </select>
        </label>
        <Button onClick={create}>{t("create")}</Button>
      </div>

      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {items.map((filter) => (
          <li key={filter.id} className="flex items-center gap-3 p-3 text-sm">
            <span className="font-mono">{filter.pattern}</span>
            <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs">
              {filter.action}
            </span>
            <span className="text-xs text-[var(--text-muted)]">{filter.scope}</span>
            <Button
              variant="danger"
              size="sm"
              className="ml-auto"
              onClick={() => remove(filter.id)}
            >
              {t("remove")}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
