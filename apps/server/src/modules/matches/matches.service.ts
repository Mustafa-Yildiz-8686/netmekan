import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { MatchGame, MatchList, MatchView } from "@netmekan/contracts";
import { applyMatchMove, initialMatchState, type MatchState } from "@netmekan/games";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import type { RequestAuth } from "../auth/auth.types.js";

@Injectable()
export class MatchesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(auth: RequestAuth, gameKey: MatchGame): Promise<MatchView> {
    const match = await this.prisma.gameMatch.create({
      data: {
        id: uuidv7(),
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        gameKey,
        playerOneId: auth.user.id,
        state: initialMatchState(gameKey) as object,
      },
      include: { playerOne: true, playerTwo: true },
    });
    return this.toView(match, auth.user.id);
  }

  async join(auth: RequestAuth, publicId: string): Promise<MatchView> {
    const match = await this.find(publicId);
    if (match.playerOneId === auth.user.id) return this.toView(match, auth.user.id);
    if (match.playerTwoId === auth.user.id) return this.toView(match, auth.user.id);
    if (match.status !== "waiting" || match.playerTwoId) {
      throw new BadRequestException({ code: "match.not_joinable" });
    }
    const updated = await this.prisma.gameMatch.update({
      where: { id: match.id },
      data: {
        playerTwoId: auth.user.id,
        status: "live",
        startedAt: new Date(),
      },
      include: { playerOne: true, playerTwo: true },
    });
    return this.toView(updated, auth.user.id);
  }

  async list(gameKey?: string): Promise<MatchList> {
    const matches = await this.prisma.gameMatch.findMany({
      where: {
        ...(gameKey && ["xox", "connect4"].includes(gameKey) ? { gameKey } : {}),
        status: { in: ["waiting", "live"] },
      },
      include: { playerOne: true, playerTwo: true },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return { items: matches.map((match) => this.toView(match, null)) };
  }

  async get(auth: RequestAuth | null, publicId: string): Promise<MatchView> {
    const match = await this.find(publicId);
    return this.toView(match, auth?.user.id ?? null);
  }

  async move(auth: RequestAuth, publicId: string, cell: number): Promise<MatchView> {
    const match = await this.find(publicId);
    if (match.status !== "live") throw new BadRequestException({ code: "match.not_live" });
    const side =
      match.playerOneId === auth.user.id ? 1 : match.playerTwoId === auth.user.id ? 2 : null;
    if (!side) throw new ForbiddenException({ code: "match.not_player" });
    const state = match.state as unknown as MatchState;
    const result = applyMatchMove(match.gameKey as MatchGame, state, side as 1 | 2, cell);
    if (result.error) throw new BadRequestException({ code: result.error });
    const next = result.state;
    const finished = next.winner !== null || next.draw;
    const updated = await this.prisma.gameMatch.update({
      where: { id: match.id },
      data: {
        state: next as object,
        moveCount: { increment: 1 },
        status: finished ? "finished" : "live",
        endedAt: finished ? new Date() : null,
        winnerId:
          next.winner === 1 ? match.playerOneId : next.winner === 2 ? match.playerTwoId : null,
        isDraw: next.draw,
      },
      include: { playerOne: true, playerTwo: true },
    });
    return this.toView(updated, auth.user.id);
  }

  private async find(publicId: string) {
    const match = await this.prisma.gameMatch.findUnique({
      where: { publicId },
      include: { playerOne: true, playerTwo: true },
    });
    if (!match) throw new NotFoundException({ code: "match.not_found" });
    return match;
  }

  private toView(
    match: {
      id: string;
      publicId: string;
      gameKey: string;
      status: string;
      playerOneId: string;
      playerTwoId: string | null;
      playerOne: { id: string; username: string; displayName: string };
      playerTwo: { id: string; username: string; displayName: string } | null;
      state: unknown;
      moveCount: number;
      winnerId: string | null;
      isDraw: boolean;
      createdAt: Date;
      startedAt: Date | null;
      endedAt: Date | null;
    },
    viewerId: string | null,
  ): MatchView {
    const player = (user: { id: string; username: string; displayName: string }) => ({
      id: user.id,
      username: user.username,
      displayName: user.displayName,
    });
    return {
      id: match.id,
      publicId: match.publicId,
      gameKey: match.gameKey as MatchView["gameKey"],
      status: match.status as MatchView["status"],
      playerOne: player(match.playerOne),
      playerTwo: match.playerTwo ? player(match.playerTwo) : null,
      state: match.state as MatchView["state"],
      moveCount: match.moveCount,
      winnerId: match.winnerId,
      isDraw: match.isDraw,
      mySide: viewerId === match.playerOneId ? 1 : viewerId === match.playerTwoId ? 2 : null,
      createdAt: match.createdAt.toISOString(),
      startedAt: match.startedAt?.toISOString() ?? null,
      endedAt: match.endedAt?.toISOString() ?? null,
    };
  }
}
