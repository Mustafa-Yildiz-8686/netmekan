"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input, Textarea } from "@netmekan/ui";
import type { PollListResponse, StandalonePollView } from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

function PollCard({ poll, onChanged }: { poll: StandalonePollView; onChanged: () => void }) {
  const t = useTranslations("Polls");
  const [choices, setChoices] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggle(optionId: string) {
    if (poll.kind === "single") {
      setChoices([optionId]);
      return;
    }
    if (poll.kind === "multiple") {
      setChoices((current) =>
        current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : current.length < poll.maxChoices
            ? [...current, optionId]
            : current,
      );
      return;
    }
    setChoices((current) =>
      current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId],
    );
  }

  async function vote() {
    setBusy(true);
    setError(null);
    const result = await apiPost(`/polls/${poll.publicId}/votes`, { optionIds: choices }, true);
    setBusy(false);
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    setChoices([]);
    onChanged();
  }

  const rankedChoices = poll.kind === "ranked" ? choices : [];

  return (
    <article className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{poll.question}</h2>
          <p className="text-xs text-[var(--text-muted)]">
            {t(`kind_${poll.kind}`)} · {t("votes", { count: poll.totalVotes })}
            {poll.isClosed ? ` · ${t("closed")}` : ""}
          </p>
        </div>
        <span className="text-xs text-[var(--text-muted)]">@{poll.author.username}</span>
      </header>

      <ul className="mt-3 space-y-2">
        {poll.options.map((option) => {
          const selected = choices.includes(option.id);
          const rank = rankedChoices.indexOf(option.id);
          return (
            <li key={option.id}>
              {poll.resultsVisible ? (
                <div className="relative overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] px-3 py-2">
                  <div
                    className="absolute inset-y-0 left-0 bg-[var(--primary)]/15"
                    style={{ width: `${option.percentage}%` }}
                    aria-hidden="true"
                  />
                  <div className="relative flex justify-between text-sm">
                    <span>{option.label}</span>
                    <span className="text-[var(--text-muted)]">
                      {option.votes} · {option.percentage}%
                    </span>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => toggle(option.id)}
                  disabled={poll.isClosed}
                  aria-pressed={selected}
                  className={`w-full rounded-[var(--radius-md)] border px-3 py-2 text-left text-sm ${
                    selected
                      ? "border-[var(--primary)] bg-[var(--primary)]/10"
                      : "border-[var(--border)] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  {poll.kind === "ranked" && selected ? (
                    <span className="mr-2 rounded-full bg-[var(--primary)] px-2 text-xs text-[var(--primary-contrast)]">
                      {rank + 1}
                    </span>
                  ) : null}
                  {option.label}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {!poll.resultsVisible && !poll.isClosed ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={vote} disabled={busy || choices.length === 0}>
            {t("vote")}
          </Button>
          {poll.kind === "ranked" ? (
            <span className="text-xs text-[var(--text-muted)]">{t("rankHint")}</span>
          ) : null}
          {poll.myChoices.length > 0 ? (
            <span className="text-xs text-[var(--text-muted)]">{t("changeHint")}</span>
          ) : null}
        </div>
      ) : null}
      {error ? <p className="mt-2 text-xs text-[var(--danger)]">{error}</p> : null}

      {poll.irv?.winner ? (
        <p className="mt-3 rounded-[var(--radius-md)] bg-[var(--surface-2)] px-3 py-2 text-sm">
          🏆{" "}
          {t("irvWinner", {
            option: poll.options.find((option) => option.id === poll.irv?.winner)?.label ?? "",
          })}
        </p>
      ) : null}
    </article>
  );
}

export function PollsIndex() {
  const t = useTranslations("Polls");
  const [items, setItems] = useState<StandalonePollView[]>([]);
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [kind, setKind] = useState("single");
  const [options, setOptions] = useState("Evet\nHayır");
  const [maxChoices, setMaxChoices] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const result = await apiGet<PollListResponse>("/polls?limit=20");
    if (result.ok) setItems(result.data.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await apiPost(
      "/polls",
      {
        question,
        kind,
        options: options
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        maxChoices: Number(maxChoices),
        resultsVisibility: "after_vote",
        allowChange: true,
        minTrustLevel: 0,
      },
      true,
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    setQuestion("");
    setOptions("Evet\nHayır");
    setOpen(false);
    await load();
  }

  return (
    <div className="mx-auto max-w-3xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
        <Button className="mt-3" size="sm" onClick={() => setOpen((value) => !value)}>
          {t("newPoll")}
        </Button>
      </header>

      {open ? (
        <form
          onSubmit={create}
          className="mt-4 space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <Input
            label={t("question")}
            name="poll-question"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            required
            maxLength={200}
          />
          <label className="block text-sm font-medium">
            {t("kind")}
            <select
              name="poll-kind"
              value={kind}
              onChange={(event) => setKind(event.target.value)}
              className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            >
              <option value="single">{t("kind_single")}</option>
              <option value="multiple">{t("kind_multiple")}</option>
              <option value="ranked">{t("kind_ranked")}</option>
            </select>
          </label>
          {kind === "multiple" ? (
            <Input
              label={t("maxChoices")}
              name="poll-max"
              type="number"
              min={1}
              max={20}
              value={maxChoices}
              onChange={(event) => setMaxChoices(event.target.value)}
            />
          ) : null}
          <Textarea
            label={t("optionsLabel")}
            name="poll-options"
            rows={5}
            value={options}
            onChange={(event) => setOptions(event.target.value)}
            hint={t("optionsHint")}
            required
          />
          {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
          <Button type="submit" disabled={busy}>
            {t("create")}
          </Button>
        </form>
      ) : null}

      <div className="mt-6 space-y-4">
        {items.map((poll) => (
          <PollCard key={poll.id} poll={poll} onChanged={load} />
        ))}
        {items.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">{t("empty")}</p>
        ) : null}
      </div>
    </div>
  );
}
