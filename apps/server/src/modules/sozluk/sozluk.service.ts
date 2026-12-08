import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  CreateSozlukEntry,
  CreateSozlukTopic,
  SozlukEntryView,
  SozlukListResponse,
  SozlukTopicDetail,
  SozlukTopicSummary,
} from "@netmekan/contracts";
import {
  markdownToPlainText,
  normalizeSozlukTitle,
  renderSozlukMarkdown,
} from "@netmekan/markdown";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { RateLimitService } from "../../core/security/rate-limit.service.js";
import type { RequestAuth } from "../auth/auth.types.js";
import { ModerationService } from "../moderation/moderation.service.js";

const PAGE_SIZE = 10;
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1_000;

function startOfIstanbulDay(offsetDays = 0): Date {
  const shifted = new Date(Date.now() + ISTANBUL_OFFSET_MS);
  const startUtc =
    Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) -
    ISTANBUL_OFFSET_MS;
  return new Date(startUtc + offsetDays * 24 * 60 * 60 * 1_000);
}

@Injectable()
export class SozlukService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly moderation: ModerationService,
    private readonly rateLimiter: RateLimitService,
  ) {}

  async list(auth: RequestAuth | null, list: string, limit: number): Promise<SozlukListResponse> {
    const select = {
      id: true,
      publicId: true,
      title: true,
      titleNormalized: true,
      entryCount: true,
      lastEntryAt: true,
      follows: auth ? { where: { userId: auth.user.id }, select: { userId: true } } : false,
    } as const;

    let topics: Array<{
      id: string;
      publicId: string;
      title: string;
      titleNormalized: string;
      entryCount: number;
      lastEntryAt: Date | null;
      follows?: Array<{ userId: string }>;
    }>;

    if (list === "gundem") {
      topics = await this.prisma.sozlukTopic.findMany({
        where: { lastEntryAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1_000) } },
        orderBy: { lastEntryAt: "desc" },
        take: limit,
        select,
      });
    } else if (list === "bugun") {
      const grouped = await this.prisma.sozlukEntry.groupBy({
        by: ["topicId"],
        where: { deletedAt: null, createdAt: { gte: startOfIstanbulDay() } },
        _count: { _all: true },
        orderBy: { _count: { topicId: "desc" } },
        take: limit,
      });
      const ids = grouped.map((row) => row.topicId);
      topics = await this.prisma.sozlukTopic.findMany({
        where: { id: { in: ids } },
        orderBy: { lastEntryAt: "desc" },
        take: limit,
        select,
      });
    } else if (list === "debe") {
      // Yesterday's most-favourited entries, in Europe/Istanbul days. Computing
      // on demand from a fixed window is reproducible; a nightly snapshot is a
      // later optimisation.
      const entries = await this.prisma.sozlukEntry.findMany({
        where: {
          deletedAt: null,
          createdAt: { gte: startOfIstanbulDay(-1), lt: startOfIstanbulDay() },
        },
        orderBy: [{ favoriteCount: "desc" }, { createdAt: "desc" }],
        take: 50,
        select: { topicId: true },
      });
      const ids = [...new Set(entries.map((entry) => entry.topicId))].slice(0, limit);
      topics = await this.prisma.sozlukTopic.findMany({
        where: { id: { in: ids } },
        select,
      });
      topics.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    } else if (list === "takip") {
      if (!auth) return { list, items: [] };
      topics = await this.prisma.sozlukTopic.findMany({
        where: { follows: { some: { userId: auth.user.id } } },
        orderBy: { lastEntryAt: "desc" },
        take: limit,
        select,
      });
    } else if (list === "caylak") {
      if (!auth || (auth.user.trustLevel < 3 && !this.isModerator(auth))) {
        return { list, items: [] };
      }
      const grouped = await this.prisma.sozlukEntry.groupBy({
        by: ["topicId"],
        where: { deletedAt: null, isNovice: true },
        _count: { _all: true },
        orderBy: { _count: { topicId: "desc" } },
        take: limit,
      });
      topics = await this.prisma.sozlukTopic.findMany({
        where: { id: { in: grouped.map((row) => row.topicId) } },
        select,
      });
    } else {
      const count = await this.prisma.sozlukTopic.count();
      if (count === 0) return { list, items: [] };
      const skip = Math.floor(Math.random() * Math.max(count - limit, 0));
      topics = await this.prisma.sozlukTopic.findMany({
        skip,
        take: limit,
        orderBy: { lastEntryAt: "desc" },
        select,
      });
    }

    return {
      list,
      items: topics.map((topic) => ({
        id: topic.id,
        publicId: topic.publicId,
        title: topic.title,
        slug: encodeURIComponent(topic.titleNormalized),
        entryCount: topic.entryCount,
        lastEntryAt: topic.lastEntryAt?.toISOString() ?? null,
        isFollowing: (topic.follows?.length ?? 0) > 0,
      })),
    };
  }

  async detail(
    auth: RequestAuth | null,
    slug: string,
    page: number,
    sort: "oldest" | "newest" | "best",
  ): Promise<SozlukTopicDetail> {
    const normalized = normalizeSozlukTitle(decodeURIComponent(slug));
    const topic = await this.prisma.sozlukTopic.findUnique({
      where: { titleNormalized: normalized },
      include: {
        follows: auth ? { where: { userId: auth.user.id }, select: { userId: true } } : false,
      },
    });
    if (!topic) throw new NotFoundException({ code: "sozluk.topic_not_found" });

    const isModerator = auth ? this.isModerator(auth) : false;
    const visible =
      auth && (isModerator || auth.user.trustLevel >= 3)
        ? {}
        : auth
          ? { OR: [{ isNovice: false }, { authorId: auth.user.id }] }
          : { isNovice: false };

    const orderBy =
      sort === "newest"
        ? [{ createdAt: "desc" as const }]
        : sort === "best"
          ? [{ favoriteCount: "desc" as const }, { createdAt: "asc" as const }]
          : [{ entryNumber: "asc" as const }];

    const entries = await this.prisma.sozlukEntry.findMany({
      where: { topicId: topic.id, deletedAt: null, ...visible },
      include: {
        author: { include: { avatarMedia: true } },
        favorites: auth ? { where: { userId: auth.user.id }, select: { userId: true } } : false,
      },
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
    });
    const hasMore = entries.length > PAGE_SIZE;
    const pageItems = hasMore ? entries.slice(0, PAGE_SIZE) : entries;

    return {
      topic: {
        id: topic.id,
        publicId: topic.publicId,
        title: topic.title,
        slug: encodeURIComponent(topic.titleNormalized),
        entryCount: topic.entryCount,
        lastEntryAt: topic.lastEntryAt?.toISOString() ?? null,
        isFollowing: (topic.follows?.length ?? 0) > 0,
      },
      entries: pageItems.map((entry) => this.toView(entry, Boolean(entry.favorites?.length))),
      nextPage: hasMore ? page + 1 : null,
      canWrite: Boolean(auth && auth.user.trustLevel >= 0),
      isModerator,
    };
  }

  async createTopic(auth: RequestAuth, input: CreateSozlukTopic): Promise<SozlukTopicDetail> {
    const title = normalizeSozlukTitle(input.title);
    if (title.length < 1 || title.length > 80) {
      throw new BadRequestException({ code: "sozluk.invalid_title" });
    }
    const existing = await this.prisma.sozlukTopic.findUnique({
      where: { titleNormalized: title },
    });
    if (existing) {
      throw new ConflictException({
        code: "sozluk.topic_exists",
        message: "Bu başlık zaten var; entry yazabilirsin.",
        topicSlug: existing.titleNormalized,
      });
    }
    await this.moderate(auth, input.firstEntry);
    const topic = await this.prisma.sozlukTopic.create({
      data: {
        id: uuidv7(),
        publicId: this.publicId(),
        title,
        titleNormalized: title,
        createdById: auth.user.id,
      },
    });
    await this.addEntry(auth, topic.id, input.firstEntry);
    return this.detail(auth, title, 1, "oldest");
  }

  async addEntry(auth: RequestAuth, topicId: string, bodyMd: string): Promise<SozlukEntryView> {
    const topic = await this.prisma.sozlukTopic.findUnique({ where: { id: topicId } });
    if (!topic) throw new NotFoundException({ code: "sozluk.topic_not_found" });
    await this.moderate(auth, bodyMd);

    const limit = await this.rateLimiter.consume(`sozluk:entry:${auth.user.id}`, 10, 3_600);
    if (!limit.allowed) {
      throw new ForbiddenException({ code: "sozluk.rate_limited" });
    }

    const entryNumber = topic.entryCount + 1;
    const novice = auth.user.trustLevel < 1;
    const entry = await this.prisma.sozlukEntry.create({
      data: {
        id: uuidv7(),
        publicId: this.publicId(),
        topicId,
        authorId: auth.user.id,
        entryNumber,
        bodyMd,
        bodyHtml: renderSozlukMarkdown(bodyMd),
        plainText: markdownToPlainText(bodyMd),
        isNovice: novice,
      },
      include: {
        author: { include: { avatarMedia: true } },
        favorites: { where: { userId: auth.user.id }, select: { userId: true } },
      },
    });
    await this.prisma.sozlukTopic.update({
      where: { id: topicId },
      data: { entryCount: { increment: 1 }, lastEntryAt: new Date() },
    });
    return this.toView(entry, false);
  }

  async addEntryBySlug(
    auth: RequestAuth,
    slug: string,
    input: CreateSozlukEntry,
  ): Promise<SozlukEntryView> {
    const normalized = normalizeSozlukTitle(decodeURIComponent(slug));
    const topic = await this.prisma.sozlukTopic.findUnique({
      where: { titleNormalized: normalized },
    });
    if (!topic) throw new NotFoundException({ code: "sozluk.topic_not_found" });
    return this.addEntry(auth, topic.id, input.bodyMd);
  }

  async updateEntry(auth: RequestAuth, entryId: string, bodyMd: string): Promise<SozlukEntryView> {
    const entry = await this.prisma.sozlukEntry.findUnique({ where: { id: entryId } });
    if (!entry || entry.deletedAt) throw new NotFoundException({ code: "sozluk.entry_not_found" });
    if (entry.authorId !== auth.user.id) {
      throw new ForbiddenException({ code: "sozluk.forbidden" });
    }
    await this.moderate(auth, bodyMd);
    const updated = await this.prisma.sozlukEntry.update({
      where: { id: entryId },
      data: {
        bodyMd,
        bodyHtml: renderSozlukMarkdown(bodyMd),
        plainText: markdownToPlainText(bodyMd),
        editedAt: new Date(),
      },
      include: {
        author: { include: { avatarMedia: true } },
        favorites: { where: { userId: auth.user.id }, select: { userId: true } },
      },
    });
    return this.toView(updated, Boolean(updated.favorites?.length));
  }

  async removeEntry(auth: RequestAuth, entryId: string): Promise<void> {
    const entry = await this.prisma.sozlukEntry.findUnique({ where: { id: entryId } });
    if (!entry || entry.deletedAt) throw new NotFoundException({ code: "sozluk.entry_not_found" });
    if (entry.authorId !== auth.user.id && !this.isModerator(auth)) {
      throw new ForbiddenException({ code: "sozluk.forbidden" });
    }
    await this.prisma.$transaction([
      this.prisma.sozlukEntry.update({
        where: { id: entryId },
        data: { deletedAt: new Date() },
      }),
      this.prisma.sozlukTopic.update({
        where: { id: entry.topicId },
        data: { entryCount: { decrement: 1 } },
      }),
    ]);
  }

  async approveEntry(auth: RequestAuth, entryId: string): Promise<void> {
    if (!this.isModerator(auth) && auth.user.trustLevel < 3) {
      throw new ForbiddenException({ code: "sozluk.forbidden" });
    }
    const entry = await this.prisma.sozlukEntry.findUnique({ where: { id: entryId } });
    if (!entry || entry.deletedAt) throw new NotFoundException({ code: "sozluk.entry_not_found" });
    await this.prisma.sozlukEntry.update({
      where: { id: entryId },
      data: { isNovice: false },
    });
  }

  async toggleFavorite(
    auth: RequestAuth,
    entryId: string,
  ): Promise<{ favorited: boolean; count: number }> {
    const entry = await this.prisma.sozlukEntry.findUnique({ where: { id: entryId } });
    if (!entry || entry.deletedAt) throw new NotFoundException({ code: "sozluk.entry_not_found" });
    const existing = await this.prisma.sozlukFavorite.findUnique({
      where: { entryId_userId: { entryId, userId: auth.user.id } },
    });
    if (existing) {
      const [, updated] = await this.prisma.$transaction([
        this.prisma.sozlukFavorite.delete({
          where: { entryId_userId: { entryId, userId: auth.user.id } },
        }),
        this.prisma.sozlukEntry.update({
          where: { id: entryId },
          data: { favoriteCount: { decrement: 1 } },
        }),
      ]);
      return { favorited: false, count: updated.favoriteCount };
    }
    const [, updated] = await this.prisma.$transaction([
      this.prisma.sozlukFavorite.create({ data: { entryId, userId: auth.user.id } }),
      this.prisma.sozlukEntry.update({
        where: { id: entryId },
        data: { favoriteCount: { increment: 1 } },
      }),
    ]);
    return { favorited: true, count: updated.favoriteCount };
  }

  async toggleFollow(auth: RequestAuth, topicId: string): Promise<{ following: boolean }> {
    const existing = await this.prisma.sozlukTopicFollow.findUnique({
      where: { topicId_userId: { topicId, userId: auth.user.id } },
    });
    if (existing) {
      await this.prisma.sozlukTopicFollow.delete({
        where: { topicId_userId: { topicId, userId: auth.user.id } },
      });
      return { following: false };
    }
    await this.prisma.sozlukTopicFollow.create({ data: { topicId, userId: auth.user.id } });
    return { following: true };
  }

  async autocomplete(query: string): Promise<SozlukTopicSummary[]> {
    const normalized = normalizeSozlukTitle(query).slice(0, 80);
    if (!normalized) return [];
    const topics = await this.prisma.sozlukTopic.findMany({
      where: { titleNormalized: { contains: normalized } },
      orderBy: [{ titleNormalized: "asc" }],
      take: 10,
      select: {
        id: true,
        publicId: true,
        title: true,
        titleNormalized: true,
        entryCount: true,
        lastEntryAt: true,
      },
    });
    return topics.map((topic) => ({
      id: topic.id,
      publicId: topic.publicId,
      title: topic.title,
      slug: encodeURIComponent(topic.titleNormalized),
      entryCount: topic.entryCount,
      lastEntryAt: topic.lastEntryAt?.toISOString() ?? null,
    }));
  }

  private async moderate(auth: RequestAuth, bodyMd: string): Promise<void> {
    await this.moderation.assertCanPost(auth.user.id);
    const filter = await this.moderation.checkText(bodyMd);
    if (filter.action === "block") {
      throw new BadRequestException({
        code: "moderation.blocked_word",
        message: "İzin verilmeyen ifade.",
      });
    }
  }

  private isModerator(auth: RequestAuth): boolean {
    return ["moderator", "admin", "owner"].includes(auth.user.roleKey);
  }

  private publicId(): string {
    return uuidv7().replaceAll("-", "").slice(0, 12);
  }

  private toView(
    entry: {
      id: string;
      publicId: string;
      entryNumber: number;
      bodyHtml: string;
      bodyMd: string;
      favoriteCount: number;
      isNovice: boolean;
      editedAt: Date | null;
      createdAt: Date;
      author: {
        id: string;
        username: string;
        displayName: string;
        trustLevel: number;
        avatarMedia: { id: string; updatedAt: Date; status: string } | null;
      };
    },
    isFavorited: boolean,
  ): SozlukEntryView {
    return {
      id: entry.id,
      publicId: entry.publicId,
      entryNumber: entry.entryNumber,
      bodyHtml: entry.bodyHtml,
      author: {
        id: entry.author.id,
        username: entry.author.username,
        displayName: entry.author.displayName,
        trustLevel: entry.author.trustLevel,
        avatarUrl:
          entry.author.avatarMedia?.status === "ready"
            ? `/api/v1/media/public/${entry.author.avatarMedia.id}/128?v=${entry.author.avatarMedia.updatedAt.getTime()}`
            : null,
      },
      favoriteCount: entry.favoriteCount,
      isFavorited,
      editedAt: entry.editedAt?.toISOString() ?? null,
      createdAt: entry.createdAt.toISOString(),
      isNovice: entry.isNovice,
    };
  }

  /** Kept for the future "debe" snapshot job and stats endpoints. */
  async debeSnapshot(): Promise<Array<{ topicId: string; entryId: string; count: number }>> {
    const entries = await this.prisma.sozlukEntry.findMany({
      where: {
        deletedAt: null,
        createdAt: { gte: startOfIstanbulDay(-1), lt: startOfIstanbulDay() },
      },
      orderBy: [{ favoriteCount: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: { id: true, topicId: true, favoriteCount: true },
    });
    return entries.map((entry) => ({
      topicId: entry.topicId,
      entryId: entry.id,
      count: entry.favoriteCount,
    }));
  }
}
