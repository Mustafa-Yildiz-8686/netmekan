import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@netmekan/db";
import type { Board, Thread, User } from "@netmekan/db";
import {
  ForumErrorCodes,
  type BoardSummary,
  type CreatePostRequest,
  type CreateThreadRequest,
  type ForumAuthor,
  type ForumCategory,
  type ForumIndexResponse,
  type ForumModerationRequest,
  type PollView,
  type PostView,
  type ReactionKind,
  type ReactionTarget,
  type ReadStateRequest,
  type SearchQuery,
  type SearchResponse,
  type SubscriptionLevel,
  type ThreadDetailResponse,
  type ThreadListResponse,
  type ThreadSummary,
} from "@netmekan/contracts";
import { excerptFromMarkdown, renderMarkdown, markdownToPlainText } from "@netmekan/markdown";
import { generatePublicId } from "../../core/security/crypto.util.js";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { FeatureFlagsService } from "../../core/feature-flags/feature-flags.service.js";
import { AuditService } from "../../core/security/audit.service.js";
import { RateLimitService } from "../../core/security/rate-limit.service.js";
import { RealtimePublisher } from "../../core/realtime/realtime.publisher.js";
import type { RequestAuth } from "../auth/auth.types.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { ModerationService } from "../moderation/moderation.service.js";
import { ReputationService } from "../reputation/reputation.service.js";

const THREADS_PER_PAGE = 20;
const POSTS_PER_PAGE = 20;
const EDIT_GRACE_MS = 5 * 60 * 1_000;
const MOD_ROLES = new Set(["moderator", "admin", "owner"]);

type AuthorWithMedia = User & {
  avatarMedia: { id: string; updatedAt: Date; status: string } | null;
};

type ThreadWithRelations = Thread & {
  board: Board;
  author: AuthorWithMedia;
  tags: Array<{ tag: { slug: string; name: string } }>;
  poll: { id: string } | null;
};

function mediaUrl(media: { id: string; updatedAt: Date; status: string } | null): string | null {
  if (!media || media.status !== "ready") return null;
  return `/api/v1/media/public/${media.id}/128?v=${media.updatedAt.getTime()}`;
}

function toAuthor(
  user: User & { avatarMedia?: { id: string; updatedAt: Date; status: string } | null },
): ForumAuthor {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: mediaUrl(user.avatarMedia ?? null),
    trustLevel: user.trustLevel,
  };
}

function pickName(locale: string, tr: string, en: string): string {
  return locale === "en" ? en : tr;
}

function slugifyTag(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

/** ts_headline inserts <mark>; escape everything else so stored text cannot inject HTML. */
function safeHeadline(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("&lt;mark&gt;", "<mark>")
    .replaceAll("&lt;/mark&gt;", "</mark>");
}

@Injectable()
export class ForumService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly rateLimiter: RateLimitService,
    private readonly notifications: NotificationsService,
    private readonly reputation: ReputationService,
    private readonly moderation: ModerationService,
    private readonly realtime: RealtimePublisher,
    private readonly flags: FeatureFlagsService,
  ) {}

  async index(locale: string): Promise<ForumIndexResponse> {
    await this.assertForumEnabled();
    const categories = await this.prisma.category.findMany({
      orderBy: { position: "asc" },
      include: {
        boards: {
          where: { isArchived: false },
          orderBy: { position: "asc" },
        },
      },
    });

    return {
      categories: categories.map<ForumCategory>((category) => ({
        id: category.id,
        slug: category.slug,
        name: pickName(locale, category.nameTr, category.nameEn),
        description: locale === "en" ? category.descriptionEn : category.descriptionTr,
        boards: category.boards.map((board) => this.toBoardSummary(board, locale)),
      })),
    };
  }

  async latest(locale: string, limit = 10): Promise<{ items: ThreadSummary[] }> {
    await this.assertForumEnabled();
    const threads = await this.prisma.thread.findMany({
      where: { deletedAt: null, isHeld: false, board: { isArchived: false } },
      include: {
        board: true,
        author: { include: { avatarMedia: true } },
        tags: { include: { tag: true } },
        poll: { select: { id: true } },
      },
      orderBy: [{ lastPostAt: "desc" }, { createdAt: "desc" }],
      take: Math.min(Math.max(limit, 1), 50),
    });
    return {
      items: threads.map((thread) => this.toThreadSummary(thread as ThreadWithRelations, locale)),
    };
  }

  async boardThreads(
    slug: string,
    page: number,
    locale: string,
    sort: "latest" | "newest" | "top" = "latest",
  ): Promise<ThreadListResponse> {
    await this.assertForumEnabled();
    const board = await this.prisma.board.findUnique({ where: { slug } });
    if (!board) {
      throw new NotFoundException({
        code: ForumErrorCodes.boardNotFound,
        message: "Forum bulunamadı.",
      });
    }
    const pageNumber = Math.max(1, page);
    const where: Prisma.ThreadWhereInput = {
      boardId: board.id,
      deletedAt: null,
      isHeld: false,
    };
    const orderBy: Prisma.ThreadOrderByWithRelationInput[] =
      sort === "newest"
        ? [{ isPinned: "desc" }, { createdAt: "desc" }]
        : sort === "top"
          ? [{ isPinned: "desc" }, { replyCount: "desc" }, { lastPostAt: "desc" }]
          : [{ isPinned: "desc" }, { lastPostAt: "desc" }, { createdAt: "desc" }];

    const [total, threads] = await Promise.all([
      this.prisma.thread.count({ where }),
      this.prisma.thread.findMany({
        where,
        include: {
          board: true,
          author: { include: { avatarMedia: true } },
          tags: { include: { tag: true } },
          poll: { select: { id: true } },
        },
        orderBy,
        skip: (pageNumber - 1) * THREADS_PER_PAGE,
        take: THREADS_PER_PAGE,
      }),
    ]);

    return {
      board: this.toBoardSummary(board, locale),
      items: threads.map((thread) => this.toThreadSummary(thread as ThreadWithRelations, locale)),
      page: pageNumber,
      pageCount: Math.ceil(total / THREADS_PER_PAGE),
      total,
    };
  }

  async thread(
    publicId: string,
    page: number,
    locale: string,
    viewer?: RequestAuth,
  ): Promise<ThreadDetailResponse> {
    await this.assertForumEnabled();
    const thread = await this.prisma.thread.findUnique({
      where: { publicId },
      include: {
        board: true,
        author: { include: { avatarMedia: true } },
        tags: { include: { tag: true } },
        poll: { select: { id: true } },
      },
    });
    if (!thread || thread.deletedAt) {
      throw new NotFoundException({
        code: ForumErrorCodes.threadNotFound,
        message: "Konu bulunamadı.",
      });
    }
    const isModerator = viewer ? MOD_ROLES.has(viewer.user.roleKey) : false;
    if (thread.isHeld && viewer?.user.id !== thread.authorId && !isModerator) {
      throw new NotFoundException({
        code: ForumErrorCodes.threadNotFound,
        message: "Konu bulunamadı.",
      });
    }

    const pageNumber = Math.max(1, page);
    const visiblePosts: Prisma.PostWhereInput = {
      threadId: thread.id,
      ...(isModerator || viewer?.user.id === thread.authorId ? {} : { isHeld: false }),
    };
    const [postCount, posts] = await Promise.all([
      this.prisma.post.count({ where: visiblePosts }),
      this.prisma.post.findMany({
        where: visiblePosts,
        include: { author: { include: { avatarMedia: true } } },
        orderBy: { postNumber: "asc" },
        skip: (pageNumber - 1) * POSTS_PER_PAGE,
        take: POSTS_PER_PAGE,
      }),
    ]);

    const postIds = posts.map((post) => post.id);
    const [reactions, bookmarks, subscription, readState, poll] = await Promise.all([
      postIds.length
        ? this.prisma.reaction.findMany({
            where: { targetType: "post", targetId: { in: postIds } },
            select: { targetId: true, kind: true, userId: true },
          })
        : Promise.resolve([]),
      viewer
        ? this.prisma.bookmark.findMany({
            where: { userId: viewer.user.id, targetType: "post", targetId: { in: postIds } },
            select: { targetId: true },
          })
        : Promise.resolve([]),
      viewer
        ? this.prisma.subscription.findUnique({
            where: { userId_threadId: { userId: viewer.user.id, threadId: thread.id } },
          })
        : Promise.resolve(null),
      viewer
        ? this.prisma.readState.findUnique({
            where: { userId_threadId: { userId: viewer.user.id, threadId: thread.id } },
          })
        : Promise.resolve(null),
      thread.poll ? this.loadPoll(thread.id, viewer?.user.id) : Promise.resolve(null),
    ]);

    void readState;
    await this.prisma.thread.update({
      where: { id: thread.id },
      data: { viewCount: { increment: 1 } },
    });

    const bookmarked = new Set(bookmarks.map((bookmark) => bookmark.targetId));
    const grouped = new Map<string, Map<ReactionKind, { count: number; reacted: boolean }>>();
    for (const reaction of reactions) {
      const kinds = grouped.get(reaction.targetId) ?? new Map();
      const entry = kinds.get(reaction.kind) ?? { count: 0, reacted: false };
      entry.count += 1;
      if (reaction.userId === viewer?.user.id) entry.reacted = true;
      kinds.set(reaction.kind, entry);
      grouped.set(reaction.targetId, kinds);
    }

    const postsView: PostView[] = posts.map((post) => ({
      id: post.id,
      publicId: post.publicId,
      postNumber: post.postNumber,
      bodyMd: post.deletedAt ? "" : post.bodyMd,
      bodyHtml: post.deletedAt ? "" : post.bodyHtml,
      author: toAuthor(post.author),
      createdAt: post.createdAt.toISOString(),
      editedAt: post.editedAt?.toISOString() ?? null,
      deleted: post.deletedAt !== null,
      replyToPostNumber: null,
      reactions: [...(grouped.get(post.id)?.entries() ?? [])].map(([kind, value]) => ({
        kind,
        count: value.count,
        reacted: value.reacted,
      })),
      reactionCount: post.reactionCount,
      isBookmarked: bookmarked.has(post.id),
    }));

    // Resolve reply-to post numbers in one query (only for the current page).
    const replyIds = posts
      .map((post) => post.replyToPostId)
      .filter((id): id is string => Boolean(id));
    if (replyIds.length) {
      const replies = await this.prisma.post.findMany({
        where: { id: { in: replyIds } },
        select: { id: true, postNumber: true },
      });
      const numbers = new Map(replies.map((reply) => [reply.id, reply.postNumber]));
      postsView.forEach((post, index) => {
        const id = posts[index]?.replyToPostId;
        post.replyToPostNumber = id ? (numbers.get(id) ?? null) : null;
      });
    }

    const summary = this.toThreadSummary(thread as ThreadWithRelations, locale);
    return {
      thread: {
        ...summary,
        board: {
          slug: thread.board.slug,
          name: pickName(locale, thread.board.nameTr, thread.board.nameEn),
          rulesMd: thread.board.rulesMd,
        },
      },
      posts: postsView,
      page: pageNumber,
      pageCount: Math.ceil(postCount / POSTS_PER_PAGE),
      poll,
      subscription: (subscription?.level as SubscriptionLevel | undefined) ?? null,
      isBookmarked: viewer
        ? Boolean(
            await this.prisma.bookmark.findUnique({
              where: {
                userId_targetType_targetId: {
                  userId: viewer.user.id,
                  targetType: "thread",
                  targetId: thread.id,
                },
              },
            }),
          )
        : false,
      canModerate: Boolean(viewer && MOD_ROLES.has(viewer.user.roleKey)),
    };
  }

  async createThread(
    auth: RequestAuth,
    input: CreateThreadRequest,
  ): Promise<{ publicId: string; slug: string; held: boolean }> {
    await this.assertForumEnabled();
    const limit = await this.rateLimiter.consume(`forum:thread:${auth.user.id}`, 10, 86_400);
    if (!limit.allowed) {
      throw new HttpException(
        { code: ForumErrorCodes.rateLimited, message: "Bugün çok fazla konu açtın." },
        429,
      );
    }
    const board = await this.prisma.board.findUnique({ where: { slug: input.boardSlug } });
    if (!board || board.isArchived) {
      throw new NotFoundException({
        code: ForumErrorCodes.boardNotFound,
        message: "Forum bulunamadı.",
      });
    }
    if (input.poll) this.validatePoll(input.poll);

    await this.moderation.assertCanPost(auth.user.id);
    const filter = await this.moderation.checkText(input.bodyMd, board.id);
    if (filter.action === "block") {
      throw new BadRequestException({
        code: "moderation.blocked_word",
        message: "İçerikte izin verilmeyen bir ifade var.",
      });
    }

    const bodyHtml = renderMarkdown(input.bodyMd);
    const plainText = markdownToPlainText(input.bodyMd);
    const publicId = generatePublicId();
    const held =
      (auth.user.trustLevel === 0 && /https?:\/\/|!\[/i.test(input.bodyMd)) ||
      filter.action === "flag";
    const tagRows = await this.resolveTags(input.tags, auth.user.trustLevel);

    await this.prisma.$transaction(async (tx) => {
      const thread = await tx.thread.create({
        data: {
          id: uuidv7(),
          publicId,
          boardId: board.id,
          authorId: auth.user.id,
          title: input.title,
          excerpt: excerptFromMarkdown(input.bodyMd),
          isHeld: held,
          postCount: 1,
          replyCount: 0,
          lastPostAt: new Date(),
          tags: { create: tagRows.map((tagId) => ({ tagId })) },
        },
      });
      const post = await tx.post.create({
        data: {
          id: uuidv7(),
          publicId: generatePublicId(),
          threadId: thread.id,
          authorId: auth.user.id,
          postNumber: 1,
          bodyMd: input.bodyMd,
          bodyHtml,
          plainText,
          isHeld: held,
        },
      });
      if (input.poll) {
        await tx.poll.create({
          data: {
            id: uuidv7(),
            threadId: thread.id,
            question: input.poll.question,
            isMultiple: input.poll.isMultiple,
            isAnonymous: input.poll.isAnonymous,
            closesAt: input.poll.closesAt ? new Date(input.poll.closesAt) : null,
            options: {
              create: input.poll.options.map((label, index) => ({
                id: uuidv7(),
                label,
                position: index,
              })),
            },
          },
        });
      }
      await tx.thread.update({
        where: { id: thread.id },
        data: { lastPostId: post.id },
      });
      await tx.board.update({
        where: { id: board.id },
        data: {
          threadCount: { increment: 1 },
          postCount: { increment: 1 },
          lastPostAt: new Date(),
        },
      });
      await tx.readState.upsert({
        where: { userId_threadId: { userId: auth.user.id, threadId: thread.id } },
        create: { userId: auth.user.id, threadId: thread.id, lastReadPostNumber: 1 },
        update: { lastReadPostNumber: 1 },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: auth.user.id,
          action: held ? "forum.thread.held" : "forum.thread.created",
          targetType: "thread",
          targetId: thread.id,
        },
      });
    });

    await this.reputation.award(auth.user.id, "first-post");
    return { publicId, slug: board.slug, held };
  }

  async createPost(
    auth: RequestAuth,
    threadPublicId: string,
    input: CreatePostRequest,
  ): Promise<{ publicId: string; postNumber: number; held: boolean }> {
    await this.assertForumEnabled();
    const limit = await this.rateLimiter.consume(`forum:post:${auth.user.id}`, 60, 3_600);
    if (!limit.allowed) {
      throw new HttpException(
        { code: ForumErrorCodes.rateLimited, message: "Çok hızlı yazıyorsun. Biraz bekle." },
        429,
      );
    }
    const thread = await this.prisma.thread.findUnique({ where: { publicId: threadPublicId } });
    if (!thread || thread.deletedAt) {
      throw new NotFoundException({
        code: ForumErrorCodes.threadNotFound,
        message: "Konu bulunamadı.",
      });
    }
    if (thread.status !== "open") {
      throw new ForbiddenException({ code: ForumErrorCodes.locked, message: "Bu konu kilitli." });
    }
    await this.moderation.assertCanPost(auth.user.id);
    const filter = await this.moderation.checkText(input.bodyMd, thread.boardId);
    if (filter.action === "block") {
      throw new BadRequestException({
        code: "moderation.blocked_word",
        message: "İçerikte izin verilmeyen bir ifade var.",
      });
    }
    const held =
      (auth.user.trustLevel === 0 && /https?:\/\/|!\[/i.test(input.bodyMd)) ||
      filter.action === "flag";
    const bodyHtml = renderMarkdown(input.bodyMd);
    const plainText = markdownToPlainText(input.bodyMd);
    const postPublicId = generatePublicId();
    const postNumber = thread.postCount + 1;

    await this.prisma.$transaction(async (tx) => {
      const post = await tx.post.create({
        data: {
          id: uuidv7(),
          publicId: postPublicId,
          threadId: thread.id,
          authorId: auth.user.id,
          postNumber,
          bodyMd: input.bodyMd,
          bodyHtml,
          plainText,
          replyToPostId: input.replyToPostId,
          isHeld: held,
        },
      });
      await tx.thread.update({
        where: { id: thread.id },
        data: {
          postCount: { increment: 1 },
          replyCount: { increment: 1 },
          lastPostAt: new Date(),
          lastPostId: post.id,
        },
      });
      await tx.board.update({
        where: { id: thread.boardId },
        data: { postCount: { increment: 1 }, lastPostAt: new Date() },
      });
      await tx.readState.upsert({
        where: { userId_threadId: { userId: auth.user.id, threadId: thread.id } },
        create: {
          userId: auth.user.id,
          threadId: thread.id,
          lastReadPostNumber: postNumber,
        },
        update: { lastReadPostNumber: postNumber },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: auth.user.id,
          action: held ? "forum.post.held" : "forum.post.created",
          targetType: "post",
          targetId: post.id,
        },
      });
    });

    this.realtime.toThread(thread.id, "thread:post", {
      publicId: thread.publicId,
      postNumber,
      authorName: auth.user.displayName,
    });
    if (!held) {
      await this.notifications.notifyPostCreated({
        threadId: thread.id,
        threadPublicId: thread.publicId,
        threadTitle: thread.title,
        postId: postPublicId,
        postNumber,
        authorId: auth.user.id,
        authorName: auth.user.displayName,
        replyToPostId: input.replyToPostId,
        bodyMd: input.bodyMd,
      });
    }

    return { publicId: postPublicId, postNumber, held };
  }

  async updatePost(auth: RequestAuth, postId: string, bodyMd: string): Promise<{ edited: true }> {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post || post.deletedAt) {
      throw new NotFoundException({
        code: ForumErrorCodes.postNotFound,
        message: "Mesaj bulunamadı.",
      });
    }
    const isModerator = MOD_ROLES.has(auth.user.roleKey);
    if (post.authorId !== auth.user.id && !isModerator) {
      throw new ForbiddenException({
        code: ForumErrorCodes.forbidden,
        message: "Bu mesajı düzenleyemezsin.",
      });
    }
    const bodyHtml = renderMarkdown(bodyMd);
    const plainText = markdownToPlainText(bodyMd);

    await this.prisma.$transaction(async (tx) => {
      if (Date.now() - post.createdAt.getTime() > EDIT_GRACE_MS) {
        await tx.postRevision.create({
          data: {
            id: uuidv7(),
            postId: post.id,
            editorId: auth.user.id,
            bodyMd: post.bodyMd,
            bodyHtml: post.bodyHtml,
            plainText: post.plainText,
          },
        });
      }
      await tx.post.update({
        where: { id: post.id },
        data: { bodyMd, bodyHtml, plainText, editedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: auth.user.id,
          action: "forum.post.edited",
          targetType: "post",
          targetId: post.id,
        },
      });
    });
    return { edited: true };
  }

  async deletePost(auth: RequestAuth, postId: string): Promise<void> {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post || post.deletedAt) {
      throw new NotFoundException({
        code: ForumErrorCodes.postNotFound,
        message: "Mesaj bulunamadı.",
      });
    }
    const isModerator = MOD_ROLES.has(auth.user.roleKey);
    if (post.authorId !== auth.user.id && !isModerator) {
      throw new ForbiddenException({
        code: ForumErrorCodes.forbidden,
        message: "Bu mesajı silemezsin.",
      });
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.post.update({
        where: { id: post.id },
        data: { deletedAt: new Date(), deletedById: auth.user.id },
      });
      await tx.thread.update({
        where: { id: post.threadId },
        data:
          post.postNumber === 1
            ? { deletedAt: new Date() }
            : { replyCount: { decrement: 1 }, postCount: { decrement: 1 } },
      });
      await tx.auditLog.create({
        data: {
          id: uuidv7(),
          actorId: auth.user.id,
          action: "forum.post.deleted",
          targetType: "post",
          targetId: post.id,
        },
      });
    });
  }

  async preview(bodyMd: string): Promise<{ html: string }> {
    await this.assertForumEnabled();
    return { html: renderMarkdown(bodyMd) };
  }

  async revisions(
    postId: string,
  ): Promise<{ revisions: Array<{ id: string; bodyHtml: string; editedAt: string }> }> {
    const revisions = await this.prisma.postRevision.findMany({
      where: { postId },
      orderBy: { editedAt: "desc" },
      take: 50,
    });
    return {
      revisions: revisions.map((revision) => ({
        id: revision.id,
        bodyHtml: revision.bodyHtml,
        editedAt: revision.editedAt.toISOString(),
      })),
    };
  }

  async react(
    auth: RequestAuth,
    targetType: ReactionTarget,
    targetId: string,
    kind: ReactionKind,
  ): Promise<{ reacted: boolean; count: number }> {
    const target = await this.resolveReactionTarget(targetType, targetId);
    if (!target) {
      throw new NotFoundException({
        code: ForumErrorCodes.postNotFound,
        message: "İçerik bulunamadı.",
      });
    }
    const key = { userId: auth.user.id, targetType, targetId };
    const existing = await this.prisma.reaction.findUnique({
      where: { userId_targetType_targetId: key },
    });
    if (existing) {
      if (existing.kind === kind) {
        return { reacted: true, count: await this.countReactions(targetType, targetId) };
      }
      await this.prisma.reaction.update({
        where: { userId_targetType_targetId: key },
        data: { kind },
      });
      return { reacted: true, count: await this.countReactions(targetType, targetId) };
    }
    await this.prisma.reaction.create({ data: { ...key, kind } });
    const count = await this.countReactions(targetType, targetId);
    if (targetType === "post") {
      await this.prisma.post.update({ where: { id: targetId }, data: { reactionCount: count } });
    }
    await this.notifications.notifyReaction({
      targetType,
      targetId,
      actorId: auth.user.id,
      actorName: auth.user.displayName,
      kind,
    });
    const targetAuthorId =
      targetType === "post"
        ? (
            await this.prisma.post.findUnique({
              where: { id: targetId },
              select: { authorId: true },
            })
          )?.authorId
        : (
            await this.prisma.thread.findUnique({
              where: { id: targetId },
              select: { authorId: true },
            })
          )?.authorId;
    if (targetAuthorId && targetAuthorId !== auth.user.id) {
      await this.reputation.add({
        userId: targetAuthorId,
        delta: kind === "like" ? 2 : 1,
        reason: `reaction_${kind}`,
        sourceType: targetType,
        sourceId: targetId,
      });
    }
    return { reacted: true, count };
  }

  async unreact(
    auth: RequestAuth,
    targetType: ReactionTarget,
    targetId: string,
  ): Promise<{ reacted: false; count: number }> {
    await this.prisma.reaction
      .delete({
        where: { userId_targetType_targetId: { userId: auth.user.id, targetType, targetId } },
      })
      .catch(() => undefined);
    const count = await this.countReactions(targetType, targetId);
    if (targetType === "post") {
      await this.prisma.post.update({ where: { id: targetId }, data: { reactionCount: count } });
    }
    return { reacted: false, count };
  }

  async bookmark(
    auth: RequestAuth,
    targetType: ReactionTarget,
    targetId: string,
  ): Promise<{ bookmarked: true }> {
    await this.prisma.bookmark.upsert({
      where: { userId_targetType_targetId: { userId: auth.user.id, targetType, targetId } },
      create: { userId: auth.user.id, targetType, targetId },
      update: {},
    });
    return { bookmarked: true };
  }

  async unbookmark(
    auth: RequestAuth,
    targetType: ReactionTarget,
    targetId: string,
  ): Promise<{ bookmarked: false }> {
    await this.prisma.bookmark
      .delete({
        where: { userId_targetType_targetId: { userId: auth.user.id, targetType, targetId } },
      })
      .catch(() => undefined);
    return { bookmarked: false };
  }

  async subscribe(
    auth: RequestAuth,
    threadPublicId: string,
    level: SubscriptionLevel,
  ): Promise<{ level: SubscriptionLevel }> {
    const thread = await this.prisma.thread.findUnique({ where: { publicId: threadPublicId } });
    if (!thread) {
      throw new NotFoundException({
        code: ForumErrorCodes.threadNotFound,
        message: "Konu bulunamadı.",
      });
    }
    await this.prisma.subscription.upsert({
      where: { userId_threadId: { userId: auth.user.id, threadId: thread.id } },
      create: { userId: auth.user.id, threadId: thread.id, level },
      update: { level },
    });
    return { level };
  }

  async read(
    auth: RequestAuth,
    threadPublicId: string,
    input: ReadStateRequest,
  ): Promise<{ ok: true }> {
    const thread = await this.prisma.thread.findUnique({ where: { publicId: threadPublicId } });
    if (!thread) {
      throw new NotFoundException({
        code: ForumErrorCodes.threadNotFound,
        message: "Konu bulunamadı.",
      });
    }
    await this.prisma.readState.upsert({
      where: { userId_threadId: { userId: auth.user.id, threadId: thread.id } },
      create: {
        userId: auth.user.id,
        threadId: thread.id,
        lastReadPostNumber: input.lastReadPostNumber,
      },
      update: { lastReadPostNumber: input.lastReadPostNumber },
    });
    return { ok: true };
  }

  async vote(auth: RequestAuth, pollId: string, optionIds: string[]): Promise<PollView> {
    const poll = await this.prisma.poll.findUnique({
      where: { id: pollId },
      include: { options: true },
    });
    if (!poll) {
      throw new NotFoundException({
        code: ForumErrorCodes.postNotFound,
        message: "Anket bulunamadı.",
      });
    }
    if (poll.closesAt && poll.closesAt <= new Date()) {
      throw new BadRequestException({
        code: ForumErrorCodes.pollClosed,
        message: "Anket kapandı.",
      });
    }
    const validIds = new Set(poll.options.map((option) => option.id));
    if (optionIds.some((id) => !validIds.has(id))) {
      throw new BadRequestException({
        code: ForumErrorCodes.invalidPoll,
        message: "Geçersiz seçenek.",
      });
    }
    if (!poll.isMultiple && optionIds.length !== 1) {
      throw new BadRequestException({
        code: ForumErrorCodes.invalidPoll,
        message: "Tek seçenek seç.",
      });
    }

    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.pollVote.findMany({
        where: { pollId, userId: auth.user.id },
      });
      if (!poll.isMultiple) {
        await tx.pollVote.deleteMany({ where: { pollId, userId: auth.user.id } });
        await tx.pollOption.updateMany({
          where: { id: { in: existing.map((vote) => vote.optionId) } },
          data: { voteCount: { decrement: 1 } },
        });
      }
      for (const optionId of optionIds) {
        const already = existing.find((vote) => vote.optionId === optionId);
        if (already) continue;
        await tx.pollVote.create({
          data: { pollId, optionId, userId: auth.user.id },
        });
        await tx.pollOption.update({
          where: { id: optionId },
          data: { voteCount: { increment: 1 } },
        });
      }
    });
    const result = await this.loadPoll(poll.threadId, auth.user.id);
    if (!result) {
      throw new NotFoundException({
        code: ForumErrorCodes.postNotFound,
        message: "Anket bulunamadı.",
      });
    }
    return result;
  }

  async moderate(
    auth: RequestAuth,
    threadPublicId: string,
    input: ForumModerationRequest,
  ): Promise<{ ok: true }> {
    if (!MOD_ROLES.has(auth.user.roleKey)) {
      throw new ForbiddenException({ code: ForumErrorCodes.forbidden, message: "Yetkin yok." });
    }
    const thread = await this.prisma.thread.findUnique({ where: { publicId: threadPublicId } });
    if (!thread) {
      throw new NotFoundException({
        code: ForumErrorCodes.threadNotFound,
        message: "Konu bulunamadı.",
      });
    }
    const data: Prisma.ThreadUpdateInput = {};
    if (input.action === "lock") data.status = "locked";
    if (input.action === "unlock") data.status = "open";
    if (input.action === "pin") data.isPinned = true;
    if (input.action === "unpin") data.isPinned = false;
    if (input.action === "feature") data.isFeatured = true;
    if (input.action === "unfeature") data.isFeatured = false;
    if (input.action === "delete") data.deletedAt = new Date();
    await this.prisma.thread.update({ where: { id: thread.id }, data });
    await this.audit.write({
      actorId: auth.user.id,
      action: `forum.thread.${input.action}`,
      targetType: "thread",
      targetId: thread.id,
      after: { reason: input.reason ?? null },
    });
    return { ok: true };
  }

  async search(query: SearchQuery): Promise<SearchResponse> {
    // Fastify can receive `+` from URLSearchParams where the browser meant a
    // space; normalise before building the tsquery.
    const normalized: SearchQuery = { ...query, q: query.q.replaceAll("+", " ").trim() };
    if (normalized.type === "users") return this.searchUsers(normalized);
    if (normalized.type === "posts") return this.searchPosts(normalized);
    return this.searchThreads(normalized);
  }

  private async searchThreads(query: SearchQuery): Promise<SearchResponse> {
    const offset = Number.parseInt(query.cursor ?? "0", 10) || 0;
    const tsQuery = Prisma.sql`websearch_to_tsquery('tr_unaccent', ${query.q})`;
    const conditions = [Prisma.sql`t.deleted_at IS NULL`, Prisma.sql`t.is_held = false`];
    if (query.board) conditions.push(Prisma.sql`b.slug = ${query.board}`);
    if (query.author) conditions.push(Prisma.sql`u.username = ${query.author}`);
    const rows = await this.prisma.$queryRaw<
      Array<{ id: string; rank: number; headline: string }>
    >(Prisma.sql`
      SELECT t.id,
             ts_rank_cd(t.search_vector, ${tsQuery}) AS rank,
             ts_headline('tr_unaccent', t.title, ${tsQuery},
               'StartSel=<mark>, StopSel=</mark>, MaxWords=25, MinWords=5') AS headline
      FROM threads t
      JOIN boards b ON b.id = t.board_id
      JOIN users u ON u.id = t.author_id
      WHERE t.search_vector @@ ${tsQuery}
        AND ${Prisma.join(conditions, " AND ")}
      ORDER BY ${query.sort === "newest" ? Prisma.sql`t.created_at DESC` : Prisma.sql`rank DESC, t.last_post_at DESC`}
      LIMIT 21 OFFSET ${offset}
    `);
    const hasMore = rows.length > 20;
    const page = rows.slice(0, 20);
    const threads = await this.prisma.thread.findMany({
      where: { id: { in: page.map((row) => row.id) } },
      include: {
        board: true,
        author: { include: { avatarMedia: true } },
        tags: { include: { tag: true } },
        poll: { select: { id: true } },
      },
    });
    const byId = new Map(threads.map((thread) => [thread.id, thread]));
    return {
      type: "threads",
      threads: page
        .map((row) => {
          const thread = byId.get(row.id);
          return thread
            ? {
                ...this.toThreadSummary(thread as ThreadWithRelations, "tr"),
                rank: Number(row.rank),
                headline: safeHeadline(row.headline),
              }
            : null;
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
      posts: [],
      users: [],
      nextCursor: hasMore ? String(offset + 20) : null,
    };
  }

  private async searchPosts(query: SearchQuery): Promise<SearchResponse> {
    const offset = Number.parseInt(query.cursor ?? "0", 10) || 0;
    const tsQuery = Prisma.sql`websearch_to_tsquery('tr_unaccent', ${query.q})`;
    const conditions = [
      Prisma.sql`p.deleted_at IS NULL`,
      Prisma.sql`p.is_held = false`,
      Prisma.sql`t.deleted_at IS NULL`,
      Prisma.sql`t.is_held = false`,
    ];
    if (query.board) conditions.push(Prisma.sql`b.slug = ${query.board}`);
    if (query.author) conditions.push(Prisma.sql`u.username = ${query.author}`);
    const rows = await this.prisma.$queryRaw<
      Array<{
        id: string;
        post_number: number;
        thread_public_id: string;
        thread_title: string;
        created_at: Date;
        rank: number;
        headline: string;
      }>
    >(Prisma.sql`
      SELECT p.id, p.post_number, t.public_id AS thread_public_id, t.title AS thread_title,
             p.created_at, ts_rank_cd(p.search_vector, ${tsQuery}) AS rank,
             ts_headline('tr_unaccent', p.plain_text, ${tsQuery},
               'StartSel=<mark>, StopSel=</mark>, MaxWords=35, MinWords=8') AS headline
      FROM posts p
      JOIN threads t ON t.id = p.thread_id
      JOIN boards b ON b.id = t.board_id
      JOIN users u ON u.id = p.author_id
      WHERE p.search_vector @@ ${tsQuery}
        AND ${Prisma.join(conditions, " AND ")}
      ORDER BY ${query.sort === "newest" ? Prisma.sql`p.created_at DESC` : Prisma.sql`rank DESC, p.created_at DESC`}
      LIMIT 21 OFFSET ${offset}
    `);
    const hasMore = rows.length > 20;
    const page = rows.slice(0, 20);
    const posts = await this.prisma.post.findMany({
      where: { id: { in: page.map((row) => row.id) } },
      include: { author: { include: { avatarMedia: true } } },
    });
    const byId = new Map(posts.map((post) => [post.id, post]));
    return {
      type: "posts",
      threads: [],
      posts: page
        .map((row) => {
          const post = byId.get(row.id);
          return post
            ? {
                postId: post.id,
                postNumber: row.post_number,
                threadPublicId: row.thread_public_id,
                threadTitle: row.thread_title,
                author: toAuthor(post.author),
                createdAt: row.created_at.toISOString(),
                headline: safeHeadline(row.headline),
                rank: Number(row.rank),
              }
            : null;
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
      users: [],
      nextCursor: hasMore ? String(offset + 20) : null,
    };
  }

  private async searchUsers(query: SearchQuery): Promise<SearchResponse> {
    const users = await this.prisma.user.findMany({
      where: {
        status: "active",
        profileVisible: true,
        hideFromSearch: false,
        OR: [
          { username: { contains: query.q, mode: "insensitive" } },
          { displayName: { contains: query.q, mode: "insensitive" } },
        ],
      },
      include: { avatarMedia: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return {
      type: "users",
      threads: [],
      posts: [],
      users: users.map((user) => ({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: mediaUrl(user.avatarMedia),
        trustLevel: user.trustLevel,
        reputation: user.reputation,
      })),
      nextCursor: null,
    };
  }

  private async loadPoll(threadId: string, userId: string | undefined): Promise<PollView | null> {
    const poll = await this.prisma.poll.findUnique({
      where: { threadId },
      include: { options: { orderBy: { position: "asc" } } },
    });
    if (!poll) return null;
    const votes = userId
      ? await this.prisma.pollVote.findMany({ where: { pollId: poll.id, userId } })
      : [];
    const totalVotes = poll.options.reduce((sum, option) => sum + option.voteCount, 0);
    return {
      id: poll.id,
      question: poll.question,
      isMultiple: poll.isMultiple,
      isAnonymous: poll.isAnonymous,
      closesAt: poll.closesAt?.toISOString() ?? null,
      totalVotes,
      hasVoted: votes.length > 0,
      canVote: Boolean(userId) && (!poll.closesAt || poll.closesAt > new Date()),
      options: poll.options.map((option) => ({
        id: option.id,
        label: option.label,
        voteCount: option.voteCount,
        percentage: totalVotes ? Math.round((option.voteCount / totalVotes) * 100) : 0,
      })),
    };
  }

  private validatePoll(poll: NonNullable<CreateThreadRequest["poll"]>): void {
    if (new Set(poll.options.map((option) => option.trim())).size !== poll.options.length) {
      throw new BadRequestException({
        code: ForumErrorCodes.invalidPoll,
        message: "Anket seçenekleri benzersiz olmalı.",
      });
    }
    if (poll.closesAt && new Date(poll.closesAt) <= new Date()) {
      throw new BadRequestException({
        code: ForumErrorCodes.invalidPoll,
        message: "Anket bitişi gelecekte olmalı.",
      });
    }
  }

  private async resolveTags(tags: string[], trustLevel: number): Promise<string[]> {
    const ids: string[] = [];
    for (const raw of tags.slice(0, 5)) {
      const slug = slugifyTag(raw);
      if (!slug) continue;
      let tag = await this.prisma.tag.findUnique({ where: { slug } });
      if (!tag) {
        if (trustLevel < 2) continue;
        tag = await this.prisma.tag.create({
          data: { id: uuidv7(), slug, name: raw.trim().slice(0, 30), usageCount: 0 },
        });
      }
      await this.prisma.tag.update({
        where: { id: tag.id },
        data: { usageCount: { increment: 1 } },
      });
      ids.push(tag.id);
    }
    return [...new Set(ids)];
  }

  private async resolveReactionTarget(
    targetType: ReactionTarget,
    targetId: string,
  ): Promise<boolean> {
    if (targetType === "post") {
      const post = await this.prisma.post.findUnique({ where: { id: targetId } });
      return Boolean(post && !post.deletedAt);
    }
    const thread = await this.prisma.thread.findUnique({ where: { id: targetId } });
    return Boolean(thread && !thread.deletedAt);
  }

  private async countReactions(targetType: ReactionTarget, targetId: string): Promise<number> {
    return this.prisma.reaction.count({ where: { targetType, targetId } });
  }

  private async assertForumEnabled(): Promise<void> {
    if (!(await this.flags.isEnabled("forum"))) {
      throw new NotFoundException({ code: "forum.disabled", message: "Forum bulunamadı." });
    }
  }

  private toBoardSummary(board: Board, locale: string): BoardSummary {
    return {
      id: board.id,
      slug: board.slug,
      name: pickName(locale, board.nameTr, board.nameEn),
      description: locale === "en" ? board.descriptionEn : board.descriptionTr,
      type: board.type,
      threadCount: board.threadCount,
      postCount: board.postCount,
      lastPostAt: board.lastPostAt?.toISOString() ?? null,
    };
  }

  private toThreadSummary(thread: ThreadWithRelations, locale: string): ThreadSummary {
    return {
      id: thread.id,
      publicId: thread.publicId,
      title: thread.title,
      excerpt: thread.excerpt,
      board: {
        slug: thread.board.slug,
        name: pickName(locale, thread.board.nameTr, thread.board.nameEn),
      },
      author: toAuthor(thread.author),
      status: thread.status,
      isPinned: thread.isPinned,
      isHeld: thread.isHeld,
      replyCount: thread.replyCount,
      viewCount: thread.viewCount,
      lastPostAt: thread.lastPostAt?.toISOString() ?? null,
      createdAt: thread.createdAt.toISOString(),
      tags: thread.tags.map(({ tag }) => ({ slug: tag.slug, name: tag.name })),
      hasPoll: Boolean(thread.poll),
    };
  }
}
