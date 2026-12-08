import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type {
  AchievementView,
  GameListResponse,
  GameSessionView,
  GameSummary,
  LeaderboardResponse,
  ScoreResult,
  StartGame,
  SubmitScore,
} from "@netmekan/contracts";
import { replayMerge } from "@netmekan/games";
import { randomUUID } from "node:crypto";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { RateLimitService } from "../../core/security/rate-limit.service.js";
import type { RequestAuth } from "../auth/auth.types.js";
import { PointsService } from "./points.service.js";

const CATALOG = [
  {
    key: "merge" as const,
    titleKey: "mergeTitle",
    descriptionKey: "mergeDescription",
    category: "puzzle" as const,
    verifiedScores: true,
  },
  {
    key: "snake" as const,
    titleKey: "snakeTitle",
    descriptionKey: "snakeDescription",
    category: "arcade" as const,
    verifiedScores: false,
  },
];

function startOfDay(): Date {
  const shifted = new Date(Date.now() + 3 * 60 * 60 * 1_000);
  return new Date(
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) -
      3 * 60 * 60 * 1_000,
  );
}

@Injectable()
export class GamesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly points: PointsService,
    private readonly rateLimiter: RateLimitService,
  ) {}

  async list(auth: RequestAuth | null): Promise<GameListResponse> {
    const items: GameSummary[] = [];
    for (const game of CATALOG) {
      const [players, myBest, dailyBest] = await Promise.all([
        this.prisma.gameSession.findMany({
          where: { gameKey: game.key, startedAt: { gte: startOfDay() } },
          distinct: ["userId"],
          select: { userId: true },
        }),
        auth
          ? this.prisma.gameSession.aggregate({
              where: {
                gameKey: game.key,
                userId: auth.user.id,
                status: "finished",
                score: { not: null },
                ...(game.verifiedScores ? { verified: true } : {}),
              },
              _max: { score: true },
            })
          : Promise.resolve({ _max: { score: null } }),
        this.prisma.gameSession.aggregate({
          where: { gameKey: game.key, mode: "daily", status: "finished", score: { not: null } },
          _max: { score: true },
        }),
      ]);
      items.push({
        ...game,
        playersToday: players.length,
        myBest: myBest._max.score,
        dailyBest: dailyBest._max.score,
      });
    }
    return { items };
  }

  async start(auth: RequestAuth, gameKey: string, input: StartGame): Promise<GameSessionView> {
    if (!CATALOG.some((game) => game.key === gameKey)) {
      throw new NotFoundException({ code: "game.not_found" });
    }
    const limit = await this.rateLimiter.consume(`game:start:${auth.user.id}`, 10, 60);
    if (!limit.allowed) {
      throw new BadRequestException({ code: "game.rate_limited" });
    }
    const session = await this.prisma.gameSession.create({
      data: {
        id: uuidv7(),
        userId: auth.user.id,
        gameKey,
        mode: input.mode,
        seed:
          input.mode === "daily" ? `daily:${new Date().toISOString().slice(0, 10)}` : randomUUID(),
      },
    });
    return {
      id: session.id,
      gameKey: session.gameKey as GameSessionView["gameKey"],
      mode: session.mode,
      seed: session.seed,
      startedAt: session.startedAt.toISOString(),
    };
  }

  async submit(
    auth: RequestAuth,
    gameKey: string,
    sessionId: string,
    input: SubmitScore,
  ): Promise<ScoreResult> {
    const session = await this.prisma.gameSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== auth.user.id || session.gameKey !== gameKey) {
      throw new NotFoundException({ code: "game.session_not_found" });
    }
    const elapsed = Date.now() - session.startedAt.getTime();
    if (elapsed > 6 * 60 * 60 * 1_000) {
      throw new BadRequestException({ code: "game.session_expired" });
    }
    if (session.status === "finished") {
      const best = await this.best(gameKey, auth.user.id, session.verified);
      return {
        score: session.score ?? 0,
        verified: session.verified,
        best,
        pointsAwarded: 0,
        newAchievements: [],
      };
    }

    let verified: boolean;
    if (gameKey === "merge") {
      if (!input.moves || input.moves.length === 0) {
        throw new BadRequestException({ code: "game.moves_required" });
      }
      if (elapsed < 500) throw new BadRequestException({ code: "game.too_fast" });
      const replay = replayMerge(session.seed, input.moves);
      if (replay.invalidMoveAt !== null) {
        throw new BadRequestException({
          code: "game.invalid_replay",
          message: `Geçersiz hamle: ${replay.invalidMoveAt}`,
        });
      }
      if (replay.state.score !== input.score) {
        throw new BadRequestException({
          code: "game.score_mismatch",
          message: "Skor hamle kaydıyla eşleşmiyor.",
        });
      }
      verified = true;
    } else {
      // Snake has no deterministic replay yet. Reject impossible score rates and
      // keep the result out of the verified board.
      const seconds = Math.max(elapsed, input.durationMs) / 1_000;
      if (input.score > seconds * 25 + 100) {
        throw new BadRequestException({ code: "game.implausible_score" });
      }
      verified = false;
    }

    const updated = await this.prisma.gameSession.update({
      where: { id: session.id },
      data: {
        status: "finished",
        score: input.score,
        durationMs: input.durationMs,
        moves: input.moves ?? undefined,
        verified,
        endedAt: new Date(),
      },
    });
    const best = await this.best(gameKey, auth.user.id, verified);
    let pointsAwarded = 0;
    if (verified && input.score > 0) {
      pointsAwarded = await this.points.award({
        userId: auth.user.id,
        amount: Math.min(20, 1 + Math.floor(input.score / 200)),
        reason: `game:${gameKey}`,
        sourceType: "game_session",
        sourceId: session.id,
      });
    }
    const newAchievements = await this.grantAchievements(auth.user.id, gameKey, input.score);
    return {
      score: updated.score ?? input.score,
      verified,
      best,
      pointsAwarded,
      newAchievements,
    };
  }

  async leaderboard(gameKey: string, period: string): Promise<LeaderboardResponse> {
    if (!CATALOG.some((game) => game.key === gameKey)) {
      throw new NotFoundException({ code: "game.not_found" });
    }
    const since =
      period === "daily"
        ? startOfDay()
        : period === "weekly"
          ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1_000)
          : period === "monthly"
            ? new Date(Date.now() - 30 * 24 * 60 * 60 * 1_000)
            : new Date(0);
    const sessions = await this.prisma.gameSession.findMany({
      where: {
        gameKey,
        status: "finished",
        score: { not: null },
        endedAt: { gte: since },
        ...(gameKey === "merge" ? { verified: true } : {}),
      },
      include: { user: { select: { username: true, displayName: true } } },
      orderBy: [{ score: "desc" }, { endedAt: "asc" }],
      take: 500,
    });
    const seen = new Set<string>();
    const items = [];
    for (const session of sessions) {
      if (seen.has(session.userId)) continue;
      seen.add(session.userId);
      items.push({
        rank: items.length + 1,
        username: session.user.username,
        displayName: session.user.displayName,
        score: session.score ?? 0,
        verified: session.verified,
        achievedAt: (session.endedAt ?? session.startedAt).toISOString(),
      });
      if (items.length >= 20) break;
    }
    return { gameKey: gameKey as LeaderboardResponse["gameKey"], period, items };
  }

  async achievements(userId: string): Promise<AchievementView[]> {
    const badges = await this.prisma.userBadge.findMany({
      where: { userId, badge: { key: { startsWith: "game-" } } },
      include: { badge: true },
      orderBy: { grantedAt: "desc" },
    });
    return badges.map((entry) => ({
      key: entry.badge.key,
      name: entry.badge.nameTr,
      description: entry.badge.description,
      grantedAt: entry.grantedAt.toISOString(),
    }));
  }

  private async best(gameKey: string, userId: string, verifiedOnly: boolean): Promise<number> {
    const result = await this.prisma.gameSession.aggregate({
      where: {
        gameKey,
        userId,
        status: "finished",
        score: { not: null },
        ...(verifiedOnly ? { verified: true } : {}),
      },
      _max: { score: true },
    });
    return result._max.score ?? 0;
  }

  private async grantAchievements(
    userId: string,
    gameKey: string,
    score: number,
  ): Promise<string[]> {
    const granted: string[] = [];
    const rules: Array<{ key: string; condition: boolean }> = [
      { key: "game-first", condition: true },
      { key: "game-merge-128", condition: gameKey === "merge" && score >= 128 },
      { key: "game-merge-512", condition: gameKey === "merge" && score >= 512 },
    ];
    const finished = await this.prisma.gameSession.count({
      where: { userId, status: "finished" },
    });
    rules.push({ key: "game-ten", condition: finished >= 10 });
    for (const rule of rules) {
      if (!rule.condition) continue;
      const badge = await this.prisma.badge.findUnique({ where: { key: rule.key } });
      if (!badge) continue;
      const existing = await this.prisma.userBadge.findUnique({
        where: { userId_badgeId: { userId, badgeId: badge.id } },
      });
      if (existing) continue;
      await this.prisma.userBadge.create({
        data: { userId, badgeId: badge.id, reason: "game" },
      });
      granted.push(rule.key);
    }
    return granted;
  }
}
