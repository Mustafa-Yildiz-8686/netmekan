"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { GameSessionView, ScoreResult } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiPost } from "@/lib/auth-client";

const GRID = 20;
const CELL = 16;
const TICK_MS = 110;

interface Point {
  x: number;
  y: number;
}

export function SnakeGameView() {
  const t = useTranslations("Games");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const snakeRef = useRef<Point[]>([]);
  const foodRef = useRef<Point>({ x: 10, y: 10 });
  const directionRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirectionRef = useRef<Point>({ x: 1, y: 0 });
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef(0);
  const scoreRef = useRef(0);
  const [session, setSession] = useState<GameSessionView | null>(null);
  const [score, setScore] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "#0b1220";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#f97316";
    context.fillRect(
      foodRef.current.x * CELL + 2,
      foodRef.current.y * CELL + 2,
      CELL - 4,
      CELL - 4,
    );
    snakeRef.current.forEach((segment, index) => {
      context.fillStyle = index === 0 ? "#22c55e" : "#16a34a";
      context.fillRect(segment.x * CELL + 1, segment.y * CELL + 1, CELL - 2, CELL - 2);
    });
  }, []);

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setPlaying(false);
  }, []);

  const finish = useCallback(
    async (sessionView: GameSessionView, finalScore: number) => {
      stop();
      setBusy(true);
      const response = await apiPost<ScoreResult>(
        `/games/snake/sessions/${sessionView.id}/score`,
        {
          score: finalScore,
          durationMs: Date.now() - startedAtRef.current,
        },
        true,
      );
      setBusy(false);
      if (!response.ok) {
        setError(response.error.message);
        return;
      }
      setResult(response.data);
    },
    [stop],
  );

  const start = useCallback(async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    const response = await apiPost<GameSessionView>(
      "/games/snake/sessions",
      { mode: "solo" },
      true,
    );
    setBusy(false);
    if (!response.ok) {
      setError(response.error.status === 401 ? t("login") : response.error.message);
      return;
    }
    setSession(response.data);
    snakeRef.current = [
      { x: 8, y: 10 },
      { x: 7, y: 10 },
      { x: 6, y: 10 },
    ];
    directionRef.current = { x: 1, y: 0 };
    nextDirectionRef.current = { x: 1, y: 0 };
    foodRef.current = { x: 14, y: 10 };
    scoreRef.current = 0;
    setScore(0);
    setPlaying(true);
    startedAtRef.current = Date.now();
    draw();

    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      const snake = snakeRef.current;
      const direction = nextDirectionRef.current;
      directionRef.current = direction;
      const head = snake[0]!;
      const next = { x: head.x + direction.x, y: head.y + direction.y };
      const hitsWall = next.x < 0 || next.y < 0 || next.x >= GRID || next.y >= GRID;
      const hitsSelf = snake.some((segment) => segment.x === next.x && segment.y === next.y);
      if (hitsWall || hitsSelf) {
        void finish(response.data, scoreRef.current);
        return;
      }
      const ate = next.x === foodRef.current.x && next.y === foodRef.current.y;
      snakeRef.current = [next, ...snake.slice(0, ate ? snake.length : -1)];
      if (ate) {
        scoreRef.current += 10;
        setScore(scoreRef.current);
        let food: Point;
        do {
          food = {
            x: Math.floor(Math.random() * GRID),
            y: Math.floor(Math.random() * GRID),
          };
        } while (snakeRef.current.some((segment) => segment.x === food.x && segment.y === food.y));
        foodRef.current = food;
      }
      draw();
    }, TICK_MS);
  }, [draw, finish, t]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const map: Record<string, Point> = {
        ArrowUp: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 },
        w: { x: 0, y: -1 },
        s: { x: 0, y: 1 },
        a: { x: -1, y: 0 },
        d: { x: 1, y: 0 },
      };
      const next = map[event.key];
      if (!next) return;
      event.preventDefault();
      const current = directionRef.current;
      if (current.x + next.x === 0 && current.y + next.y === 0) return;
      nextDirectionRef.current = next;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function endNow() {
    if (!session) return;
    await finish(session, score);
  }

  return (
    <div className="mx-auto max-w-lg py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black tracking-tight">{t("snakeTitle")}</h1>
        <Link href="/games" className="text-sm text-[var(--link)] hover:underline">
          ← {t("title")}
        </Link>
      </div>
      <p className="mt-1 text-sm text-[var(--text-muted)]">{t("snakeDescription")}</p>

      <div className="mt-4 flex items-center justify-between text-sm">
        <span>
          {t("score")}: <strong>{score}</strong>
        </span>
        <span className="text-xs text-[var(--text-muted)]">{t("snakeControls")}</span>
      </div>
      <canvas
        ref={canvasRef}
        width={GRID * CELL}
        height={GRID * CELL}
        className="mt-2 w-full rounded-[var(--radius-lg)] border border-[var(--border)]"
        aria-label={t("snakeTitle")}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={start} disabled={busy}>
          {playing ? t("restart") : t("start")}
        </Button>
        {playing ? (
          <Button variant="secondary" onClick={endNow} disabled={busy}>
            {t("finish")}
          </Button>
        ) : null}
      </div>
      {result ? (
        <div className="mt-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 text-sm">
          <p>
            {t("result", { score: result.score, best: result.best, points: result.pointsAwarded })}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">{t("unverified")}</p>
        </div>
      ) : null}
      {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}
