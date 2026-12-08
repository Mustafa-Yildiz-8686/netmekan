import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  CreatePoll,
  PollListResponse,
  StandalonePollView,
  VotePoll,
} from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { RateLimitService } from "../../core/security/rate-limit.service.js";
import type { RequestAuth } from "../auth/auth.types.js";
import { ModerationService } from "../moderation/moderation.service.js";
import { instantRunoff } from "./instant-runoff.js";

@Injectable()
export class PollsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderation: ModerationService,
    private readonly rateLimiter: RateLimitService,
  ) {}

  async list(
    auth: RequestAuth | null,
    cursor: string | undefined,
    limit: number,
  ): Promise<PollListResponse> {
    const polls = await this.prisma.standalonePoll.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: this.include(auth),
    });
    const hasMore = polls.length > limit;
    const page = hasMore ? polls.slice(0, limit) : polls;
    return {
      items: await Promise.all(page.map((poll) => this.toView(poll, auth))),
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async get(auth: RequestAuth | null, publicId: string): Promise<StandalonePollView> {
    const poll = await this.prisma.standalonePoll.findUnique({
      where: { publicId },
      include: this.include(auth),
    });
    if (!poll) throw new NotFoundException({ code: "poll.not_found" });
    return this.toView(poll, auth);
  }

  async create(auth: RequestAuth, input: CreatePoll): Promise<StandalonePollView> {
    const limit = await this.rateLimiter.consume(`poll:create:${auth.user.id}`, 5, 3_600);
    if (!limit.allowed) throw new ForbiddenException({ code: "poll.rate_limited" });
    for (const option of input.options) {
      const filter = await this.moderation.checkText(option);
      if (filter.action === "block") {
        throw new BadRequestException({ code: "moderation.blocked_word" });
      }
    }
    if (input.closesAt && new Date(input.closesAt) <= new Date()) {
      throw new BadRequestException({ code: "poll.closes_in_past" });
    }
    const poll = await this.prisma.standalonePoll.create({
      data: {
        id: uuidv7(),
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        question: input.question,
        kind: input.kind,
        maxChoices: input.kind === "multiple" ? input.maxChoices : 1,
        closesAt: input.closesAt ? new Date(input.closesAt) : null,
        resultsVisibility: input.resultsVisibility,
        allowChange: input.allowChange,
        minTrustLevel: input.minTrustLevel,
        createdById: auth.user.id,
        options: {
          create: input.options.map((label, index) => ({
            id: uuidv7(),
            label,
            position: index,
          })),
        },
      },
      include: this.include(auth),
    });
    return this.toView(poll, auth);
  }

  async vote(auth: RequestAuth, publicId: string, input: VotePoll): Promise<StandalonePollView> {
    const poll = await this.prisma.standalonePoll.findUnique({
      where: { publicId },
      include: { options: true, votes: { where: { userId: auth.user.id } } },
    });
    if (!poll) throw new NotFoundException({ code: "poll.not_found" });
    if (poll.closesAt && poll.closesAt <= new Date()) {
      throw new BadRequestException({ code: "poll.closed" });
    }
    if (auth.user.trustLevel < poll.minTrustLevel) {
      throw new ForbiddenException({ code: "poll.trust" });
    }
    if (poll.votes.length > 0 && !poll.allowChange) {
      throw new ConflictException({ code: "poll.already_voted" });
    }

    const optionIds = [...new Set(input.optionIds)];
    const valid = new Set(poll.options.map((option) => option.id));
    if (optionIds.some((id) => !valid.has(id))) {
      throw new BadRequestException({ code: "poll.invalid_option" });
    }
    if (poll.kind === "ranked" && optionIds.length !== poll.options.length) {
      throw new BadRequestException({ code: "poll.rank_all_options" });
    }
    if (poll.kind === "single" && optionIds.length !== 1) {
      throw new BadRequestException({ code: "poll.single_choice" });
    }
    if (poll.kind === "multiple" && optionIds.length > poll.maxChoices) {
      throw new BadRequestException({ code: "poll.too_many_choices" });
    }

    await this.prisma.$transaction([
      this.prisma.standalonePollVote.deleteMany({
        where: { pollId: poll.id, userId: auth.user.id },
      }),
      this.prisma.standalonePollVote.createMany({
        data: optionIds.map((optionId, index) => ({
          id: uuidv7(),
          pollId: poll.id,
          optionId,
          userId: auth.user.id,
          rank: poll.kind === "ranked" ? index : 1,
        })),
      }),
    ]);
    return this.get(auth, publicId);
  }

  private include(auth: RequestAuth | null) {
    return {
      options: { orderBy: { position: "asc" as const }, include: { votes: true } },
      createdBy: { select: { username: true, displayName: true } },
      votes: auth
        ? { where: { userId: auth.user.id }, select: { optionId: true, rank: true } }
        : false,
    };
  }

  private async toView(
    poll: {
      id: string;
      publicId: string;
      question: string;
      kind: string;
      maxChoices: number;
      closesAt: Date | null;
      resultsVisibility: string;
      allowChange: boolean;
      isAnonymous: boolean;
      minTrustLevel: number;
      createdAt: Date;
      createdBy: { username: string; displayName: string };
      options: Array<{ id: string; label: string; votes: Array<{ rank: number; userId: string }> }>;
      votes?: Array<{ optionId: string; rank: number }>;
    },
    _auth: RequestAuth | null,
  ): Promise<StandalonePollView> {
    const isClosed = Boolean(poll.closesAt && poll.closesAt <= new Date());
    const myChoices = (poll.votes ?? []).map((vote) => vote.optionId);
    const resultsVisible =
      poll.resultsVisibility === "always" ||
      (poll.resultsVisibility === "after_vote" && myChoices.length > 0) ||
      (poll.resultsVisibility === "after_close" && isClosed);
    const totalVotes = new Set(
      poll.options.flatMap((option) => option.votes.map((vote) => vote.userId)),
    ).size;
    const options = poll.options.map((option) => {
      // Ranked polls count first preferences in the bar chart; the full ballot
      // ordering is used by the instant-runoff calculation below.
      const votes =
        poll.kind === "ranked"
          ? option.votes.filter((vote) => vote.rank === 1).length
          : option.votes.length;
      return {
        id: option.id,
        label: option.label,
        votes: resultsVisible ? votes : 0,
        percentage: resultsVisible && totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0,
      };
    });

    let irv: StandalonePollView["irv"] = null;
    if (poll.kind === "ranked" && resultsVisible) {
      const ballots = new Map<string, Array<{ optionId: string; rank: number }>>();
      for (const option of poll.options) {
        for (const vote of option.votes) {
          const ballot = ballots.get(vote.userId) ?? [];
          ballot.push({ optionId: option.id, rank: vote.rank });
          ballots.set(vote.userId, ballot);
        }
      }
      const rankedBallots = [...ballots.values()].map((ballot) =>
        ballot.sort((a, b) => a.rank - b.rank).map((entry) => entry.optionId),
      );
      irv = instantRunoff(
        poll.options.map((option) => option.id),
        rankedBallots,
      );
    }

    return {
      id: poll.id,
      publicId: poll.publicId,
      question: poll.question,
      kind: poll.kind as StandalonePollView["kind"],
      maxChoices: poll.maxChoices,
      closesAt: poll.closesAt?.toISOString() ?? null,
      resultsVisibility: poll.resultsVisibility as StandalonePollView["resultsVisibility"],
      allowChange: poll.allowChange,
      isAnonymous: poll.isAnonymous,
      minTrustLevel: poll.minTrustLevel,
      author: poll.createdBy,
      createdAt: poll.createdAt.toISOString(),
      totalVotes: resultsVisible ? totalVotes : 0,
      options,
      myChoices,
      resultsVisible,
      isClosed,
      irv,
    };
  }
}
