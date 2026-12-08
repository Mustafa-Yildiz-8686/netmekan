"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { GameListResponse, LeaderboardResponse, PointsBalance } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/auth-client";

export function GamesPortal() {
  const t = useTranslations("Games");
  const [games, setGames] = useState<GameListResponse["items"]>([]);
  const [points, setPoints] = useState<PointsBalance | null>(null);
  const [board, setBoard] = useState<LeaderboardResponse | null>(null);

  useEffect(() => {
    apiGet<GameListResponse>("/games").then((result) => {
      if (result.ok) setGames(result.data.items);
    });
    apiGet<PointsBalance>("/me/points").then((result) => {
      if (result.ok) setPoints(result.data);
    });
    apiGet<LeaderboardResponse>("/games/merge/leaderboard?period=all").then((result) => {
      if (result.ok) setBoard(result.data);
    });
  }, []);

  return (
    <div className="mx-auto max-w-5xl py-8">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
        </div>
        <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm">
          <span className="text-[var(--text-muted)]">{t("points")}: </span>
          <strong>{points?.balance ?? 0} NP</strong>
        </div>
      </header>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {games.map((game) => (
          <article
            key={game.key}
            className="flex flex-col rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{t(game.titleKey)}</h2>
              <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--text-muted)]">
                {t(`category_${game.category}`)}
              </span>
            </div>
            <p className="mt-2 flex-1 text-sm text-[var(--text-muted)]">{t(game.descriptionKey)}</p>
            <p className="mt-3 text-xs text-[var(--text-muted)]">
              {t("playersToday", { count: game.playersToday })}
              {game.myBest !== null ? ` · ${t("myBest", { score: game.myBest })}` : ""}
              {game.verifiedScores ? ` · ${t("verified")}` : ` · ${t("unverified")}`}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/games/${game.key}`}
                className="rounded-[var(--radius-md)] bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast)]"
              >
                {t("play")}
              </Link>
              {game.key === "merge" ? (
                <Link
                  href="/games/merge?mode=daily"
                  className="rounded-[var(--radius-md)] border border-[var(--border)] px-4 py-2 text-sm hover:bg-[var(--surface-2)]"
                >
                  {t("daily")}
                </Link>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-bold">
          {t("leaderboard")} · {t("mergeTitle")}
        </h2>
        <ol className="mt-3 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
          {board?.items.map((entry) => (
            <li key={entry.username} className="flex items-center gap-3 px-4 py-2 text-sm">
              <span className="w-6 text-[var(--text-muted)]">#{entry.rank}</span>
              <Link
                href={`/u/${entry.username}`}
                className="min-w-0 flex-1 truncate text-[var(--link)]"
              >
                {entry.displayName}
              </Link>
              <span className="font-mono">{entry.score}</span>
            </li>
          ))}
          {board && board.items.length === 0 ? (
            <li className="p-4 text-sm text-[var(--text-muted)]">{t("leaderboardEmpty")}</li>
          ) : null}
        </ol>
      </section>

      <div className="mt-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="text-lg font-bold">{t("multiplayerTitle")}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("multiplayerDescription")}</p>
        <Link
          href="/games/multiplayer"
          className="mt-3 inline-block rounded-[var(--radius-md)] bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast)]"
        >
          {t("multiplayerCta")}
        </Link>
      </div>
      <p className="mt-6 text-xs text-[var(--text-muted)]">{t("moreSoon")}</p>
    </div>
  );
}
