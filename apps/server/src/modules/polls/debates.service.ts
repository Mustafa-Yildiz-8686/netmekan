import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  CreateDebate,
  DebateDetail,
  DebateListResponse,
  DebateSummary,
  SubmitDebateRound,
  VoteDebate,
} from "@netmekan/contracts";
import { markdownToPlainText, renderMarkdown } from "@netmekan/markdown";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { RealtimePublisher } from "../../core/realtime/realtime.publisher.js";
import type { RequestAuth } from "../auth/auth.types.js";
import { ModerationService } from "../moderation/moderation.service.js";

const TOTAL_ROUNDS: Record<string, number> = {
  oxford: 3,
  lincoln_douglas: 4,
  freeform: 2,
};

@Injectable()
export class DebatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderation: ModerationService,
    private readonly realtime: RealtimePublisher,
  ) {}

  async list(status?: string): Promise<DebateListResponse> {
    const debates = await this.prisma.debate.findMany({
      where:
        status && ["scheduled", "live", "voting", "finished"].includes(status)
          ? { status: status as "scheduled" }
          : {},
      include: { proUser: true, conUser: true },
      orderBy: [{ startsAt: "asc" }],
      take: 50,
    });
    return { items: debates.map((debate) => this.toSummary(debate)) };
  }

  async get(auth: RequestAuth | null, publicId: string): Promise<DebateDetail> {
    const debate = await this.prisma.debate.findUnique({
      where: { publicId },
      include: {
        proUser: true,
        conUser: true,
        rounds: { orderBy: [{ roundNo: "asc" }, { createdAt: "asc" }] },
        votes: true,
      },
    });
    if (!debate) throw new NotFoundException({ code: "debate.not_found" });

    const tallies = (["pre", "post"] as const).map((phase) => ({
      phase,
      pro: debate.votes.filter((vote) => vote.phase === phase && vote.choice === "pro").length,
      con: debate.votes.filter((vote) => vote.phase === phase && vote.choice === "con").length,
      undecided: debate.votes.filter((vote) => vote.phase === phase && vote.choice === "undecided")
        .length,
    }));
    const pre = tallies[0]!;
    const post = tallies[1]!;
    const preTotal = pre.pro + pre.con + pre.undecided;
    const postTotal = post.pro + post.con + post.undecided;
    const shift =
      preTotal > 0 && postTotal > 0
        ? (() => {
            const proShift = (post.pro / postTotal - pre.pro / preTotal) * 100;
            const conShift = (post.con / postTotal - pre.con / preTotal) * 100;
            return {
              pro: Math.round(proShift * 10) / 10,
              con: Math.round(conShift * 10) / 10,
              winner:
                Math.abs(proShift - conShift) < 0.05 ? null : proShift > conShift ? "pro" : "con",
            };
          })()
        : null;

    const myPreVote = auth
      ? (debate.votes.find((vote) => vote.userId === auth.user.id && vote.phase === "pre")
          ?.choice ?? null)
      : null;
    const myPostVote = auth
      ? (debate.votes.find((vote) => vote.userId === auth.user.id && vote.phase === "post")
          ?.choice ?? null)
      : null;
    const mySide = auth
      ? debate.proUserId === auth.user.id
        ? "pro"
        : debate.conUserId === auth.user.id
          ? "con"
          : null
      : null;
    const registeredBeforeStart = Boolean(auth && auth.user.createdAt < debate.startsAt);
    const deadlineOpen = Boolean(debate.roundDeadline && debate.roundDeadline > new Date());
    const submittedThisRound = mySide
      ? debate.rounds.some(
          (round) => round.side === mySide && round.roundNo === debate.currentRound,
        )
      : false;

    return {
      debate: this.toSummary(debate),
      rounds: debate.rounds.map((round) => ({
        id: round.id,
        side: round.side as "pro" | "con",
        roundNo: round.roundNo,
        bodyHtml: round.bodyHtml,
        createdAt: round.createdAt.toISOString(),
      })),
      tallies,
      myPreVote,
      myPostVote,
      canVote: registeredBeforeStart,
      canSubmit: Boolean(mySide && debate.status === "live" && deadlineOpen && !submittedThisRound),
      canManage: Boolean(
        auth &&
        (debate.createdById === auth.user.id ||
          debate.moderatorId === auth.user.id ||
          ["moderator", "admin", "owner"].includes(auth.user.roleKey)),
      ),
      mySide,
      shift,
    };
  }

  async create(auth: RequestAuth, input: CreateDebate): Promise<DebateSummary> {
    const [pro, con] = await Promise.all([
      this.prisma.user.findUnique({ where: { username: input.proUsername } }),
      this.prisma.user.findUnique({ where: { username: input.conUsername } }),
    ]);
    if (!pro || !con || pro.id === con.id) {
      throw new BadRequestException({ code: "debate.invalid_sides" });
    }
    if (new Date(input.startsAt) < new Date(Date.now() - 60_000)) {
      throw new BadRequestException({ code: "debate.starts_in_past" });
    }
    const filter = await this.moderation.checkText(input.motion);
    if (filter.action === "block") {
      throw new BadRequestException({ code: "moderation.blocked_word" });
    }
    const debate = await this.prisma.debate.create({
      data: {
        id: uuidv7(),
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        motion: input.motion,
        format: input.format,
        topic: input.topic,
        proUserId: pro.id,
        conUserId: con.id,
        createdById: auth.user.id,
        moderatorId: auth.user.id,
        startsAt: new Date(input.startsAt),
        roundSeconds: input.roundSeconds,
      },
      include: { proUser: true, conUser: true },
    });
    return this.toSummary(debate);
  }

  async start(auth: RequestAuth, publicId: string): Promise<DebateDetail> {
    const debate = await this.requireDebate(publicId);
    this.assertModerator(auth, debate);
    if (debate.status !== "scheduled") {
      throw new BadRequestException({ code: "debate.not_scheduled" });
    }
    const now = new Date();
    const updated = await this.prisma.debate.update({
      where: { id: debate.id },
      data: {
        status: "live",
        currentRound: 1,
        roundDeadline: new Date(now.getTime() + debate.roundSeconds * 1_000),
      },
    });
    this.realtime.toThread(debate.id, "debate:state", {
      status: updated.status,
      round: updated.currentRound,
      deadline: updated.roundDeadline,
    });
    return this.get(auth, publicId);
  }

  async submitRound(
    auth: RequestAuth,
    publicId: string,
    input: SubmitDebateRound,
  ): Promise<DebateDetail> {
    const debate = await this.requireDebate(publicId);
    if (debate.status !== "live") {
      throw new BadRequestException({ code: "debate.not_live" });
    }
    if (!debate.roundDeadline || debate.roundDeadline <= new Date()) {
      throw new BadRequestException({ code: "debate.round_expired" });
    }
    const side =
      debate.proUserId === auth.user.id ? "pro" : debate.conUserId === auth.user.id ? "con" : null;
    if (!side) throw new ForbiddenException({ code: "debate.not_debater" });
    const existing = await this.prisma.debateRound.findUnique({
      where: {
        debateId_side_roundNo: {
          debateId: debate.id,
          side,
          roundNo: debate.currentRound,
        },
      },
    });
    if (existing) throw new BadRequestException({ code: "debate.already_submitted" });

    const filter = await this.moderation.checkText(input.bodyMd);
    if (filter.action === "block") {
      throw new BadRequestException({ code: "moderation.blocked_word" });
    }
    await this.prisma.debateRound.create({
      data: {
        id: uuidv7(),
        debateId: debate.id,
        side,
        roundNo: debate.currentRound,
        bodyMd: input.bodyMd,
        bodyHtml: renderMarkdown(input.bodyMd),
        plainText: markdownToPlainText(input.bodyMd),
      },
    });
    this.realtime.toThread(debate.id, "debate:round_submitted", {
      round: debate.currentRound,
      side,
    });

    const rounds = await this.prisma.debateRound.count({
      where: { debateId: debate.id, roundNo: debate.currentRound },
    });
    if (rounds >= 2) {
      const total = TOTAL_ROUNDS[debate.format] ?? 3;
      if (debate.currentRound >= total) {
        await this.prisma.debate.update({
          where: { id: debate.id },
          data: { status: "voting", roundDeadline: null },
        });
        this.realtime.toThread(debate.id, "debate:state", { status: "voting" });
      } else {
        const next = debate.currentRound + 1;
        await this.prisma.debate.update({
          where: { id: debate.id },
          data: {
            currentRound: next,
            roundDeadline: new Date(Date.now() + debate.roundSeconds * 1_000),
          },
        });
        this.realtime.toThread(debate.id, "debate:state", {
          status: "live",
          round: next,
          deadline: new Date(Date.now() + debate.roundSeconds * 1_000),
        });
      }
    }
    return this.get(auth, publicId);
  }

  async vote(auth: RequestAuth, publicId: string, input: VoteDebate): Promise<DebateDetail> {
    const debate = await this.requireDebate(publicId);
    if (auth.user.createdAt >= debate.startsAt) {
      throw new ForbiddenException({ code: "debate.registered_after_start" });
    }
    if (input.phase === "pre" && !["scheduled", "live"].includes(debate.status)) {
      throw new BadRequestException({ code: "debate.pre_vote_closed" });
    }
    if (input.phase === "post" && !["voting", "finished"].includes(debate.status)) {
      throw new BadRequestException({ code: "debate.post_vote_not_open" });
    }
    await this.prisma.debateVote.upsert({
      where: {
        debateId_userId_phase: { debateId: debate.id, userId: auth.user.id, phase: input.phase },
      },
      create: {
        debateId: debate.id,
        userId: auth.user.id,
        phase: input.phase,
        choice: input.choice,
      },
      update: { choice: input.choice },
    });
    this.realtime.toThread(debate.id, "debate:vote_update", { phase: input.phase });
    return this.get(auth, publicId);
  }

  async close(auth: RequestAuth, publicId: string): Promise<DebateDetail> {
    const debate = await this.requireDebate(publicId);
    this.assertModerator(auth, debate);
    if (!["voting", "live"].includes(debate.status)) {
      throw new BadRequestException({ code: "debate.not_votable" });
    }
    const detail = await this.get(auth, publicId);
    await this.prisma.debate.update({
      where: { id: debate.id },
      data: {
        status: "finished",
        closedAt: new Date(),
        winnerSide: detail.shift?.winner ?? null,
      },
    });
    this.realtime.toThread(debate.id, "debate:state", {
      status: "finished",
      winnerSide: detail.shift?.winner ?? null,
    });
    return this.get(auth, publicId);
  }

  private async requireDebate(publicId: string) {
    const debate = await this.prisma.debate.findUnique({ where: { publicId } });
    if (!debate) throw new NotFoundException({ code: "debate.not_found" });
    return debate;
  }

  private assertModerator(
    auth: RequestAuth,
    debate: { createdById: string; moderatorId: string | null },
  ) {
    if (
      debate.createdById !== auth.user.id &&
      debate.moderatorId !== auth.user.id &&
      !["moderator", "admin", "owner"].includes(auth.user.roleKey)
    ) {
      throw new ForbiddenException({ code: "debate.forbidden" });
    }
  }

  private toSummary(debate: {
    id: string;
    publicId: string;
    motion: string;
    format: string;
    topic: string | null;
    status: string;
    startsAt: Date;
    currentRound: number;
    roundDeadline: Date | null;
    winnerSide: string | null;
    proUser: { username: string; displayName: string };
    conUser: { username: string; displayName: string };
  }): DebateSummary {
    return {
      id: debate.id,
      publicId: debate.publicId,
      motion: debate.motion,
      format: debate.format,
      topic: debate.topic,
      status: debate.status as DebateSummary["status"],
      startsAt: debate.startsAt.toISOString(),
      pro: { username: debate.proUser.username, displayName: debate.proUser.displayName },
      con: { username: debate.conUser.username, displayName: debate.conUser.displayName },
      currentRound: debate.currentRound,
      roundDeadline: debate.roundDeadline?.toISOString() ?? null,
      winnerSide: debate.winnerSide,
    };
  }
}
