import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@netmekan/db";
import type {
  DashboardResponse,
  MediaPurpose,
  MemberListQuery,
  MemberListResponse,
  MuteRequest,
  ProfileUpdate,
  PublicProfile,
} from "@netmekan/contracts";
import { PrismaService } from "../../core/database/prisma.service.js";
import { AuditService } from "../../core/security/audit.service.js";
import { normalizeUsername } from "../../core/security/identity.util.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { ReputationService } from "../reputation/reputation.service.js";

const ONLINE_WINDOW_MS = 5 * 60 * 1_000;

type MediaSummary = { id: string; updatedAt: Date; status: string } | null;

function mediaUrl(media: MediaSummary, variant: string): string | null {
  if (!media || media.status !== "ready") return null;
  return `/api/v1/media/public/${media.id}/${variant}?v=${media.updatedAt.getTime()}`;
}

@Injectable()
export class ProfilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly reputation: ReputationService,
  ) {}

  async getProfile(viewerId: string | undefined, username: string): Promise<PublicProfile> {
    const user = await this.prisma.user.findUnique({
      where: { usernameNormalized: normalizeUsername(username) },
      include: {
        avatarMedia: { select: { id: true, updatedAt: true, status: true } },
        bannerMedia: { select: { id: true, updatedAt: true, status: true } },
        _count: { select: { followers: true, following: true } },
      },
    });

    if (!user || user.status !== "active") {
      throw new NotFoundException({ code: "profile.not_found", message: "Profil bulunamadı." });
    }

    const isSelf = viewerId === user.id;

    if (!isSelf && viewerId) {
      const blockedByOwner = await this.prisma.block.findUnique({
        where: { blockerId_blockedId: { blockerId: user.id, blockedId: viewerId } },
      });
      if (blockedByOwner) {
        // Silent block: behave as if the profile does not exist.
        throw new NotFoundException({ code: "profile.not_found", message: "Profil bulunamadı." });
      }
    }

    if (!user.profileVisible && !viewerId) {
      throw new NotFoundException({ code: "profile.not_found", message: "Profil bulunamadı." });
    }

    const [following, mute, blockedByMe, hasBlockedMe] = viewerId
      ? await Promise.all([
          this.prisma.follow.findUnique({
            where: { followerId_followingId: { followerId: viewerId, followingId: user.id } },
          }),
          this.prisma.mute.findUnique({
            where: { muterId_mutedId: { muterId: viewerId, mutedId: user.id } },
          }),
          this.prisma.block.findUnique({
            where: { blockerId_blockedId: { blockerId: viewerId, blockedId: user.id } },
          }),
          this.prisma.block.findUnique({
            where: { blockerId_blockedId: { blockerId: user.id, blockedId: viewerId } },
          }),
        ])
      : [null, null, null, null];

    const isMuted = Boolean(mute && (!mute.until || mute.until > new Date()));
    const canDm =
      !isSelf &&
      !blockedByMe &&
      !hasBlockedMe &&
      user.dmPolicy !== "nobody" &&
      (user.dmPolicy === "everyone" || Boolean(following));

    const lastSeenAt = user.showLastSeen || isSelf ? user.lastSeenAt : null;
    const online =
      Boolean(lastSeenAt) &&
      (user.showOnlineStatus || isSelf) &&
      Date.now() - (lastSeenAt as Date).getTime() < ONLINE_WINDOW_MS;

    return {
      id: user.id,
      publicId: user.publicId,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      pronouns: user.pronouns,
      location: user.location,
      website: user.website,
      links: Array.isArray(user.links) ? (user.links as PublicProfile["links"]) : [],
      signature: user.signature,
      avatarUrl: mediaUrl(user.avatarMedia, "128"),
      bannerUrl: mediaUrl(user.bannerMedia, "1600"),
      trustLevel: user.trustLevel,
      reputation: user.reputation,
      createdAt: user.createdAt.toISOString(),
      lastSeenAt: lastSeenAt?.toISOString() ?? null,
      online,
      stats: {
        followers: user._count.followers,
        following: user._count.following,
        posts: 0,
      },
      viewer: {
        isSelf,
        isFollowing: Boolean(following),
        isMuted,
        isBlockedByMe: Boolean(blockedByMe),
        hasBlockedMe: Boolean(hasBlockedMe),
        canDm,
      },
      settings: isSelf
        ? {
            showOnlineStatus: user.showOnlineStatus,
            showLastSeen: user.showLastSeen,
            showFollowers: user.showFollowers,
            profileVisible: user.profileVisible,
            hideFromSearch: user.hideFromSearch,
            dmPolicy: user.dmPolicy,
          }
        : null,
    };
  }

  async updateProfile(userId: string, input: ProfileUpdate): Promise<PublicProfile> {
    const data: Prisma.UserUpdateInput = {};
    if (input.displayName !== undefined) data.displayName = input.displayName;
    if (input.bio !== undefined) data.bio = input.bio;
    if (input.pronouns !== undefined) data.pronouns = input.pronouns;
    if (input.location !== undefined) data.location = input.location;
    if (input.website !== undefined) data.website = input.website;
    if (input.links !== undefined) data.links = input.links;
    if (input.signature !== undefined) data.signature = input.signature;
    if (input.showOnlineStatus !== undefined) data.showOnlineStatus = input.showOnlineStatus;
    if (input.showLastSeen !== undefined) data.showLastSeen = input.showLastSeen;
    if (input.showFollowers !== undefined) data.showFollowers = input.showFollowers;
    if (input.profileVisible !== undefined) data.profileVisible = input.profileVisible;
    if (input.hideFromSearch !== undefined) data.hideFromSearch = input.hideFromSearch;
    if (input.dmPolicy !== undefined) data.dmPolicy = input.dmPolicy;

    const updated = await this.prisma.user.update({ where: { id: userId }, data });
    if (updated.bio) await this.reputation.award(userId, "autobiographer");
    return this.getProfile(userId, updated.username);
  }

  async follow(viewerId: string, targetId: string): Promise<{ following: true }> {
    if (viewerId === targetId) {
      throw new BadRequestException({
        code: "social.self",
        message: "Kendini takip edemezsin.",
      });
    }
    await this.requireTarget(targetId);
    if (await this.isBlockedEitherWay(viewerId, targetId)) {
      throw new ForbiddenException({ code: "social.blocked", message: "Bu işlem yapılamıyor." });
    }

    const existing = await this.prisma.follow.findUnique({
      where: { followerId_followingId: { followerId: viewerId, followingId: targetId } },
      select: { followerId: true },
    });
    await this.prisma.follow.upsert({
      where: { followerId_followingId: { followerId: viewerId, followingId: targetId } },
      create: { followerId: viewerId, followingId: targetId },
      update: {},
    });
    if (!existing) {
      const viewer = await this.prisma.user.findUnique({
        where: { id: viewerId },
        select: { displayName: true },
      });
      if (viewer) {
        await this.notifications.notifyFollow({
          actorId: viewerId,
          actorName: viewer.displayName,
          targetId,
        });
      }
    }
    return { following: true };
  }

  async unfollow(viewerId: string, targetId: string): Promise<{ following: false }> {
    await this.prisma.follow.deleteMany({
      where: { followerId: viewerId, followingId: targetId },
    });
    return { following: false };
  }

  async block(viewerId: string, targetId: string): Promise<{ blocked: true }> {
    if (viewerId === targetId) {
      throw new BadRequestException({ code: "social.self", message: "Kendini engelleyemezsin." });
    }
    await this.requireTarget(targetId);

    await this.prisma.$transaction([
      this.prisma.block.upsert({
        where: { blockerId_blockedId: { blockerId: viewerId, blockedId: targetId } },
        create: { blockerId: viewerId, blockedId: targetId },
        update: {},
      }),
      this.prisma.follow.deleteMany({
        where: {
          OR: [
            { followerId: viewerId, followingId: targetId },
            { followerId: targetId, followingId: viewerId },
          ],
        },
      }),
    ]);
    await this.audit.write({
      actorId: viewerId,
      action: "social.block",
      targetType: "user",
      targetId,
    });
    return { blocked: true };
  }

  async unblock(viewerId: string, targetId: string): Promise<{ blocked: false }> {
    await this.prisma.block.deleteMany({
      where: { blockerId: viewerId, blockedId: targetId },
    });
    await this.audit.write({
      actorId: viewerId,
      action: "social.unblock",
      targetType: "user",
      targetId,
    });
    return { blocked: false };
  }

  async mute(viewerId: string, targetId: string, input: MuteRequest): Promise<{ muted: true }> {
    if (viewerId === targetId) {
      throw new BadRequestException({ code: "social.self", message: "Kendini susturamazsın." });
    }
    await this.requireTarget(targetId);
    const until = input.until ? new Date(input.until) : null;
    if (until && until <= new Date()) {
      throw new BadRequestException({
        code: "social.invalid_until",
        message: "Susturma bitişi gelecekte olmalı.",
      });
    }
    await this.prisma.mute.upsert({
      where: { muterId_mutedId: { muterId: viewerId, mutedId: targetId } },
      create: { muterId: viewerId, mutedId: targetId, until },
      update: { until },
    });
    return { muted: true };
  }

  async unmute(viewerId: string, targetId: string): Promise<{ muted: false }> {
    await this.prisma.mute.deleteMany({
      where: { muterId: viewerId, mutedId: targetId },
    });
    return { muted: false };
  }

  async members(query: MemberListQuery): Promise<MemberListResponse> {
    const where: Prisma.UserWhereInput = {
      status: "active",
      profileVisible: true,
      hideFromSearch: false,
      ...(query.q
        ? {
            OR: [
              { username: { contains: query.q, mode: "insensitive" } },
              { displayName: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const users = await this.prisma.user.findMany({
      where,
      include: { avatarMedia: { select: { id: true, updatedAt: true, status: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: query.limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });

    const hasMore = users.length > query.limit;
    const page = hasMore ? users.slice(0, query.limit) : users;

    return {
      items: page.map((user) => ({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: mediaUrl(user.avatarMedia, "128"),
        trustLevel: user.trustLevel,
        reputation: user.reputation,
        createdAt: user.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async dashboard(userId: string): Promise<DashboardResponse> {
    const [user, mediaCount, recentMedia, activeSessions, mfa] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        include: { _count: { select: { followers: true, following: true } } },
      }),
      this.prisma.media.count({ where: { ownerId: userId, status: "ready" } }),
      this.prisma.media.findMany({
        where: { ownerId: userId, status: "ready", deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          id: true,
          updatedAt: true,
          purpose: true,
          createdAt: true,
          status: true,
        },
      }),
      this.prisma.session.count({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      }),
      this.prisma.mfaTotp.findUnique({ where: { userId } }),
    ]);

    if (!user) {
      throw new NotFoundException({ code: "profile.not_found", message: "Profil bulunamadı." });
    }

    const completenessFields = [
      Boolean(user.bio),
      Boolean(user.avatarMediaId),
      Boolean(user.pronouns),
      Boolean(user.location),
      Boolean(user.website),
      Boolean(user.signature),
      user.emailVerifiedAt !== null,
    ];
    const profileCompleteness = Math.round(
      (completenessFields.filter(Boolean).length / completenessFields.length) * 100,
    );

    return {
      profileCompleteness,
      counts: {
        followers: user._count.followers,
        following: user._count.following,
        media: mediaCount,
        unreadNotifications: 0,
      },
      security: {
        mfaEnabled: Boolean(mfa?.enabledAt),
        activeSessions,
        emailVerified: user.emailVerifiedAt !== null,
      },
      recentMedia: recentMedia.map((media) => ({
        id: media.id,
        url: `/api/v1/media/public/${media.id}/thumb?v=${media.updatedAt.getTime()}`,
        purpose: media.purpose as MediaPurpose,
        createdAt: media.createdAt.toISOString(),
      })),
    };
  }

  async assertCanInteract(viewerId: string, targetId: string): Promise<void> {
    if (await this.isBlockedEitherWay(viewerId, targetId)) {
      throw new ForbiddenException({ code: "social.blocked", message: "Bu işlem yapılamıyor." });
    }
  }

  private async isBlockedEitherWay(a: string, b: string): Promise<boolean> {
    const block = await this.prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: a, blockedId: b },
          { blockerId: b, blockedId: a },
        ],
      },
      select: { blockerId: true },
    });
    return Boolean(block);
  }

  private async requireTarget(targetId: string): Promise<void> {
    const target = await this.prisma.user.findUnique({
      where: { id: targetId },
      select: { status: true },
    });
    if (!target || target.status !== "active") {
      throw new NotFoundException({ code: "profile.not_found", message: "Kullanıcı bulunamadı." });
    }
  }
}
