"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { MatchList, MatchView } from "@netmekan/contracts";
import { Link, useRouter } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";
import { useRealtime } from "@/components/realtime-provider";

export function MultiplayerLobby() {
  const t = useTranslations("Matches");
  const router = useRouter();
  const [items, setItems] = useState<MatchView[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<MatchList>("/matches");
    if (result.ok) setItems(result.data.items);
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5_000);
    return () => clearInterval(timer);
  }, [load]);

  async function create(gameKey: "xox" | "connect4") {
    setError(null);
    const result = await apiPost<MatchView>("/matches", { gameKey }, true);
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    router.push(`/games/multiplayer/${result.data.publicId}`);
  }

  async function join(publicId: string) {
    const result = await apiPost<MatchView>(`/matches/${publicId}/join`, {}, true);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    router.push(`/games/multiplayer/${publicId}`);
  }

  return (
    <div className="mx-auto max-w-3xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" onClick={() => create("xox")}>
            {t("newXox")}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => create("connect4")}>
            {t("newConnect4")}
          </Button>
        </div>
      </header>
      {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
      <ul className="mt-5 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {items.map((match) => (
          <li key={match.id} className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {t(`game_${match.gameKey}`)} ·{" "}
                {match.status === "waiting" ? t("waiting") : t("live")}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                @{match.playerOne.username}
                {match.playerTwo ? ` vs @${match.playerTwo.username}` : ` · ${t("openSeat")}`}
              </p>
            </div>
            <Button
              size="sm"
              variant={match.status === "waiting" ? "primary" : "secondary"}
              onClick={() =>
                match.status === "waiting"
                  ? join(match.publicId)
                  : router.push(`/games/multiplayer/${match.publicId}`)
              }
            >
              {match.status === "waiting" ? t("join") : t("watch")}
            </Button>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="p-4 text-sm text-[var(--text-muted)]">{t("empty")}</li>
        ) : null}
      </ul>
    </div>
  );
}

export function MatchBoard({ publicId }: { publicId: string }) {
  const t = useTranslations("Matches");
  const { socket } = useRealtime();
  const [match, setMatch] = useState<MatchView | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<MatchView>(`/matches/${publicId}`);
    if (result.ok) setMatch(result.data);
  }, [publicId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    socket.emit("match:join", { publicId });
    const onState = (next: MatchView) => setMatch(next);
    socket.on("match:state", onState);
    return () => {
      socket.off("match:state", onState);
    };
  }, [socket, publicId]);

  function play(cell: number) {
    if (!socket || !match || match.mySide === null) return;
    socket.emit("match:move", { publicId, cell });
  }

  if (!match) return <p className="py-10 text-sm text-[var(--text-muted)]">{t("loading")}</p>;

  const myTurn =
    match.mySide !== null && match.status === "live" && match.state.turn === match.mySide;
  const symbol = (value: number) =>
    match.gameKey === "xox"
      ? value === 1
        ? "×"
        : value === 2
          ? "○"
          : ""
      : value === 1
        ? "🔴"
        : value === 2
          ? "🟡"
          : "";

  return (
    <div className="mx-auto max-w-lg py-8">
      <Link href="/games/multiplayer" className="text-sm text-[var(--link)] hover:underline">
        ← {t("title")}
      </Link>
      <h1 className="mt-2 text-2xl font-black tracking-tight">{t(`game_${match.gameKey}`)}</h1>
      <p className="text-sm text-[var(--text-muted)]">
        @{match.playerOne.username} vs{" "}
        {match.playerTwo ? `@${match.playerTwo.username}` : t("waitingForPlayer")}
      </p>
      <p className="mt-1 text-sm">
        {match.status === "finished"
          ? match.isDraw
            ? t("draw")
            : `${t("winner")}: ${
                match.winnerId === match.playerOne.id
                  ? match.playerOne.displayName
                  : (match.playerTwo?.displayName ?? "")
              }`
          : myTurn
            ? t("yourTurn")
            : match.status === "waiting"
              ? t("waiting")
              : t("theirTurn")}
      </p>
      {match.mySide === null ? (
        <p className="mt-2 text-xs text-[var(--text-muted)]">{t("spectator")}</p>
      ) : null}

      {match.gameKey === "xox" ? (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {match.state.cells.map((value, index) => (
            <button
              key={index}
              type="button"
              onClick={() => play(index)}
              disabled={value !== 0 || !myTurn}
              aria-label={`${t("cell")} ${index + 1}`}
              className="flex aspect-square items-center justify-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] text-4xl font-black disabled:opacity-70"
            >
              {symbol(value)}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-4">
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 7 }, (_, column) => (
              <Button
                key={column}
                size="sm"
                variant="secondary"
                onClick={() => play(column)}
                disabled={!myTurn}
              >
                ↓
              </Button>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1 rounded-[var(--radius-lg)] bg-[var(--surface-2)] p-2">
            {Array.from({ length: 42 }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="flex aspect-square items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-lg"
              >
                {symbol(match.state.cells[index] ?? 0)}
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-[var(--text-muted)]">{t("realtimeHint")}</p>
    </div>
  );
}
