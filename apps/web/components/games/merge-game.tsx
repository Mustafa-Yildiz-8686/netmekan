"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { GameSessionView, ScoreResult, SubmitScore } from "@netmekan/contracts";
import { MergeGame, type Direction, type MergeState } from "@netmekan/games";
import { Link } from "@/i18n/navigation";
import { apiPost } from "@/lib/auth-client";

const TILE_COLORS: Record<number, string> = {
  0: "var(--surface)",
  2: "#eee4da",
  4: "#ede0c8",
  8: "#f2b179",
  16: "#f59563",
  32: "#f67c5f",
  64: "#f65e3b",
  128: "#edcf72",
  256: "#edcc61",
  512: "#edc850",
  1024: "#edc53f",
  2048: "#edc22e",
};

const KEYS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "up",
  s: "down",
  a: "left",
  d: "right",
};

export function MergeGameView() {
  const t = useTranslations("Games");
  const searchParams = useSearchParams();
  const [session, setSession] = useState<GameSessionView | null>(null);
  const [state, setState] = useState<MergeState | null>(null);
  const [moves, setMoves] = useState<Direction[]>([]);
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const gameRef = useRef<MergeGame | null>(null);
  const startedAt = useRef<number>(0);

  const start = useCallback(async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    const result = await apiPost<GameSessionView>(
      "/games/merge/sessions",
      { mode: searchParams.get("mode") === "daily" ? "daily" : "solo" },
      true,
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    const game = new MergeGame(result.data.seed);
    gameRef.current = game;
    startedAt.current = Date.now();
    setMoves([]);
    setSession(result.data);
    setState(game.snapshot());
  }, [searchParams, t]);

  const move = useCallback((direction: Direction) => {
    const game = gameRef.current;
    if (!game || game.over) return;
    if (!game.move(direction).moved) return;
    setMoves((current) => [...current, direction]);
    setState(game.snapshot());
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const direction = KEYS[event.key];
      if (!direction) return;
      event.preventDefault();
      move(direction);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  async function submit() {
    if (!session || !state) return;
    setBusy(true);
    setError(null);
    const payload: SubmitScore = {
      score: state.score,
      moves,
      durationMs: Date.now() - startedAt.current,
    };
    const response = await apiPost<ScoreResult>(
      `/games/merge/sessions/${session.id}/score`,
      payload,
      true,
    );
    setBusy(false);
    if (!response.ok) {
      setError(response.error.message);
      return;
    }
    setResult(response.data);
  }

  return (
    <div className="mx-auto max-w-lg py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight">{t("mergeTitle")}</h1>
        <Link href="/games" className="text-sm text-[var(--link)] hover:underline">
          ← {t("title")}
        </Link>
      </div>
      <p className="mt-1 text-sm text-[var(--text-muted)]">{t("mergeDescription")}</p>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        {searchParams.get("mode") === "daily" ? t("daily") : t("solo")}
      </p>

      {!session ? (
        <Button className="mt-4" onClick={start} disabled={busy}>
          {t("start")}
        </Button>
      ) : (
        <>
          <div className="mt-4 flex items-center justify-between text-sm">
            <span>
              {t("score")}: <strong>{state?.score ?? 0}</strong>
            </span>
            <span className="text-[var(--text-muted)]">{t("moves", { count: moves.length })}</span>
          </div>
          <div
            className="mt-2 grid grid-cols-4 gap-2 rounded-[var(--radius-lg)] bg-[var(--surface-2)] p-2"
            role="group"
            aria-label={t("mergeTitle")}
          >
            {state?.board.flatMap((row, rowIndex) =>
              row.map((value, columnIndex) => (
                <div
                  key={`${rowIndex}-${columnIndex}`}
                  className="flex aspect-square items-center justify-center rounded-[var(--radius-md)] text-xl font-black"
                  style={{
                    background: TILE_COLORS[Math.min(value, 2048)] ?? "#3c3a32",
                    color: value >= 8 ? "#fff" : "var(--text)",
                  }}
                >
                  {value || ""}
                </div>
              )),
            )}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:hidden">
            <Button variant="secondary" onClick={() => move("left")}>
              ←
            </Button>
            <Button variant="secondary" onClick={() => move("right")}>
              →
            </Button>
            <Button variant="secondary" onClick={() => move("up")}>
              ↑
            </Button>
            <Button variant="secondary" onClick={() => move("down")}>
              ↓
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {state?.over ? (
              <Button onClick={submit} disabled={busy}>
                {t("finish")}
              </Button>
            ) : (
              <Button variant="secondary" onClick={submit} disabled={busy}>
                {t("submitScore")}
              </Button>
            )}
            <Button variant="secondary" onClick={start} disabled={busy}>
              {t("restart")}
            </Button>
            <span className="text-xs text-[var(--text-muted)]">{t("arrowHint")}</span>
          </div>
        </>
      )}

      {result ? (
        <div className="mt-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
          <p>
            {t("result", { score: result.score, best: result.best, points: result.pointsAwarded })}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {result.verified ? t("verified") : t("unverified")}
            {result.newAchievements.length > 0 ? ` · 🏅 ${result.newAchievements.join(", ")}` : ""}
          </p>
        </div>
      ) : null}
      {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}
