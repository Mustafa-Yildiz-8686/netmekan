"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { DebateDetail, DebateListResponse, DebateSummary } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";

export function DebateIndex() {
  const t = useTranslations("Debate");
  const locale = useLocale();
  const [items, setItems] = useState<DebateSummary[]>([]);
  const [open, setOpen] = useState(false);
  const [motion, setMotion] = useState("");
  const [proUsername, setPro] = useState("");
  const [conUsername, setCon] = useState("");
  const [startsIn, setStartsIn] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const result = await apiGet<DebateListResponse>("/debates");
    if (result.ok) setItems(result.data.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await apiPost<DebateSummary>(
      "/debates",
      {
        motion,
        proUsername,
        conUsername,
        startsAt: new Date(Date.now() + Number(startsIn) * 60_000).toISOString(),
        format: "oxford",
        roundSeconds: 300,
      },
      true,
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    setMotion("");
    setPro("");
    setCon("");
    setOpen(false);
    await load();
  }

  const formatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const statusLabel: Record<string, string> = {
    scheduled: t("status_scheduled"),
    live: t("status_live"),
    voting: t("status_voting"),
    finished: t("status_finished"),
  };

  return (
    <div className="mx-auto max-w-4xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
        <Button size="sm" className="mt-3" onClick={() => setOpen((value) => !value)}>
          {t("newDebate")}
        </Button>
      </header>

      {open ? (
        <form
          onSubmit={create}
          className="mt-4 grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2"
        >
          <div className="sm:col-span-2">
            <Input
              label={t("motion")}
              name="debate-motion"
              value={motion}
              onChange={(event) => setMotion(event.target.value)}
              required
              maxLength={240}
              hint={t("motionHint")}
            />
          </div>
          <Input
            label={t("proUsername")}
            name="debate-pro"
            value={proUsername}
            onChange={(event) => setPro(event.target.value)}
            required
          />
          <Input
            label={t("conUsername")}
            name="debate-con"
            value={conUsername}
            onChange={(event) => setCon(event.target.value)}
            required
          />
          <Input
            label={t("startsIn")}
            name="debate-start"
            type="number"
            min={1}
            max={1440}
            value={startsIn}
            onChange={(event) => setStartsIn(event.target.value)}
          />
          <div className="flex items-end">
            <Button type="submit" disabled={busy}>
              {t("create")}
            </Button>
          </div>
          {error ? <p className="text-xs text-[var(--danger)] sm:col-span-2">{error}</p> : null}
        </form>
      ) : null}

      <ul className="mt-6 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {items.map((debate) => (
          <li key={debate.id} className="p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5">
                {statusLabel[debate.status]}
              </span>
              <span>{formatter.format(new Date(debate.startsAt))}</span>
            </div>
            <h2 className="mt-1 text-lg font-semibold">
              <Link href={`/debate/${debate.publicId}`} className="hover:text-[var(--primary)]">
                {debate.motion}
              </Link>
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              <span className="font-medium text-[var(--text)]">Pro:</span> @{debate.pro.username} ·{" "}
              <span className="font-medium text-[var(--text)]">Con:</span> @{debate.con.username}
            </p>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="p-4 text-sm text-[var(--text-muted)]">{t("empty")}</li>
        ) : null}
      </ul>
    </div>
  );
}

export function DebateDetailView({ publicId }: { publicId: string }) {
  const t = useTranslations("Debate");
  const [detail, setDetail] = useState<DebateDetail | null>(null);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    const result = await apiGet<DebateDetail>(`/debates/${publicId}`);
    if (result.ok) setDetail(result.data);
    else setError(result.error.message);
  }, [publicId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);

  async function act(path: string, payload: unknown = {}) {
    if (!detail) return;
    setBusy(true);
    setError(null);
    const result = await apiPost(`/debates/${detail.debate.publicId}${path}`, payload, true);
    setBusy(false);
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    await load();
  }

  if (!detail) {
    return <p className="py-10 text-sm text-[var(--text-muted)]">{error ?? t("loading")}</p>;
  }

  const debate = detail.debate;
  const remaining =
    debate.roundDeadline !== null
      ? Math.max(0, Math.floor((new Date(debate.roundDeadline).getTime() - now) / 1_000))
      : null;
  const time =
    remaining !== null
      ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`
      : null;
  return (
    <div className="mx-auto max-w-4xl py-8">
      <Link href="/debate" className="text-sm text-[var(--link)] hover:underline">
        ← {t("title")}
      </Link>
      <header className="mt-3 border-b border-[var(--border)] pb-4">
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--text-muted)]">
          {t(`status_${debate.status}`)} ·{" "}
          {t("roundOf", { current: debate.currentRound, total: 3 })}
          {time ? ` · ⏱ ${time}` : ""}
        </p>
        <h1 className="mt-1 text-3xl font-black leading-tight tracking-tight">{debate.motion}</h1>
        <p className="mt-2 text-sm">
          <strong className="text-[var(--primary)]">Pro</strong> @{debate.pro.username} —{" "}
          <strong className="text-[var(--danger)]">Con</strong> @{debate.con.username}
        </p>
        {detail.shift ? (
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {t("shift", {
              pro: detail.shift.pro.toFixed(1),
              con: detail.shift.con.toFixed(1),
            })}
            {debate.winnerSide ? ` · ${t("winner", { side: debate.winnerSide })}` : ""}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {detail.canManage && debate.status === "scheduled" ? (
            <Button size="sm" onClick={() => act("/start")} disabled={busy}>
              {t("start")}
            </Button>
          ) : null}
          {detail.canManage && (debate.status === "live" || debate.status === "voting") ? (
            <Button size="sm" variant="secondary" onClick={() => act("/close")} disabled={busy}>
              {t("close")}
            </Button>
          ) : null}
        </div>
      </header>

      <section className="mt-4 grid gap-4 sm:grid-cols-2">
        {(["pre", "post"] as const).map((phase) => {
          const tally = detail.tallies.find((item) => item.phase === phase)!;
          const myVote = phase === "pre" ? detail.myPreVote : detail.myPostVote;
          const open =
            phase === "pre"
              ? ["scheduled", "live"].includes(debate.status)
              : ["voting", "finished"].includes(debate.status);
          return (
            <div
              key={phase}
              className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <h2 className="text-sm font-bold">
                {phase === "pre" ? t("preVote") : t("postVote")}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {t("tally", { pro: tally.pro, con: tally.con, undecided: tally.undecided })}
              </p>
              {open && detail.canVote ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {(["pro", "con", "undecided"] as const).map((choice) => (
                    <Button
                      key={choice}
                      size="sm"
                      variant={myVote === choice ? "primary" : "secondary"}
                      disabled={busy}
                      onClick={() => act("/votes", { phase, choice })}
                    >
                      {t(`choice_${choice}`)}
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </section>

      <section className="mt-6 space-y-4">
        {detail.rounds.map((round) => (
          <article
            key={round.id}
            className={`rounded-[var(--radius-lg)] border p-4 ${
              round.side === "pro"
                ? "border-[var(--primary)]/40 bg-[var(--primary)]/5"
                : "border-[var(--danger)]/40 bg-[var(--danger)]/5"
            }`}
          >
            <p className="text-xs font-bold uppercase tracking-[0.14em]">
              {round.side} · {t("round", { number: round.roundNo })}
            </p>
            <div
              className="prose-netmekan mt-2 text-sm"
              dangerouslySetInnerHTML={{ __html: round.bodyHtml }}
            />
          </article>
        ))}
        {detail.rounds.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">{t("noRounds")}</p>
        ) : null}
      </section>

      {detail.canSubmit ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void act("/rounds", { bodyMd: body }).then(() => setBody(""));
          }}
          className="mt-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <label className="block text-sm font-medium">
            {t("submitRound", { side: detail.mySide ?? "" })}
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={5}
              required
              className="mt-1 block w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
          </label>
          {error ? <p className="mt-2 text-xs text-[var(--danger)]">{error}</p> : null}
          <Button type="submit" className="mt-3" disabled={busy}>
            {t("submit")}
          </Button>
        </form>
      ) : null}

      {error && !detail.canSubmit ? (
        <p className="mt-3 text-xs text-[var(--danger)]">{error}</p>
      ) : null}
    </div>
  );
}
