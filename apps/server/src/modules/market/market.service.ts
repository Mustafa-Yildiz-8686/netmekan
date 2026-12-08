import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  CreateListing,
  ListingDetail,
  ListingList,
  ListingSummary,
} from "@netmekan/contracts";
import { renderMarkdown } from "@netmekan/markdown";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import type { RequestAuth } from "../auth/auth.types.js";

const PHONE_RE = /(?:\+?\d[\d\s().-]{8,}\d)/g;

@Injectable()
export class MarketService {
  constructor(private readonly prisma: PrismaService) {}

  async categories() {
    return this.prisma.marketCategory.findMany({ orderBy: { nameTr: "asc" } });
  }

  async list(
    auth: RequestAuth | null,
    input: { category?: string; q?: string; city?: string; maxPrice?: number },
  ): Promise<ListingList> {
    const listings = await this.prisma.listing.findMany({
      where: {
        status: "active",
        ...(input.category ? { category: { slug: input.category } } : {}),
        ...(input.city ? { city: { contains: input.city, mode: "insensitive" } } : {}),
        ...(input.maxPrice ? { priceMinor: { lte: input.maxPrice } } : {}),
        ...(input.q
          ? {
              OR: [
                { title: { contains: input.q, mode: "insensitive" } },
                { description: { contains: input.q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        seller: { select: { username: true, displayName: true } },
        favorites: auth ? { where: { userId: auth.user.id }, select: { userId: true } } : false,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return {
      items: listings.map((listing) => this.toSummary(listing, Boolean(listing.favorites?.length))),
    };
  }

  async detail(auth: RequestAuth | null, publicId: string): Promise<ListingDetail> {
    const listing = await this.prisma.listing.findUnique({
      where: { publicId },
      include: {
        category: true,
        seller: { select: { username: true, displayName: true } },
        favorites: auth ? { where: { userId: auth.user.id }, select: { userId: true } } : false,
      },
    });
    if (!listing) throw new NotFoundException({ code: "market.not_found" });
    const canSee =
      listing.status === "active" ||
      listing.sellerId === auth?.user.id ||
      ["admin", "owner"].includes(auth?.user.roleKey ?? "");
    if (!canSee) throw new NotFoundException({ code: "market.not_found" });
    const html = auth
      ? listing.descriptionHtml
      : listing.descriptionHtml.replace(PHONE_RE, "[telefon gizli]");
    return {
      listing: this.toSummary(listing, Boolean(listing.favorites?.length)),
      descriptionHtml: html,
      canContact: Boolean(auth && listing.sellerId !== auth.user.id),
    };
  }

  async create(auth: RequestAuth, input: CreateListing): Promise<ListingSummary> {
    if (auth.user.trustLevel < 2) throw new ForbiddenException({ code: "market.trust" });
    const category = await this.prisma.marketCategory.findUnique({
      where: { slug: input.categorySlug },
    });
    if (!category) throw new BadRequestException({ code: "market.category_not_found" });
    const count = await this.prisma.listing.count({ where: { sellerId: auth.user.id } });
    const requiresReview = count < 3 || category.restricted;
    const listing = await this.prisma.listing.create({
      data: {
        id: uuidv7(),
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        sellerId: auth.user.id,
        categoryId: category.id,
        kind: input.kind,
        title: input.title,
        description: input.description,
        descriptionHtml: renderMarkdown(input.description),
        priceMinor: input.kind === "free" ? 0 : input.priceMinor,
        condition: input.condition,
        city: input.city,
        images: input.imageUrl ? [input.imageUrl] : [],
        status: requiresReview ? "pending" : "active",
        isRestricted: category.restricted,
        approvedAt: requiresReview ? null : new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1_000),
      },
      include: {
        category: true,
        seller: { select: { username: true, displayName: true } },
        favorites: { where: { userId: auth.user.id }, select: { userId: true } },
      },
    });
    return this.toSummary(listing, false);
  }

  async setStatus(
    auth: RequestAuth,
    publicId: string,
    status: "reserved" | "sold" | "active",
  ): Promise<ListingSummary> {
    const listing = await this.prisma.listing.findUnique({ where: { publicId } });
    if (!listing) throw new NotFoundException({ code: "market.not_found" });
    if (
      listing.sellerId !== auth.user.id &&
      !["moderator", "admin", "owner"].includes(auth.user.roleKey)
    ) {
      throw new ForbiddenException({ code: "market.forbidden" });
    }
    const updated = await this.prisma.listing.update({
      where: { id: listing.id },
      data: { status },
      include: {
        category: true,
        seller: { select: { username: true, displayName: true } },
        favorites: { where: { userId: auth.user.id }, select: { userId: true } },
      },
    });
    return this.toSummary(updated, Boolean(updated.favorites.length));
  }

  async approve(auth: RequestAuth, publicId: string): Promise<void> {
    if (!["moderator", "admin", "owner"].includes(auth.user.roleKey)) {
      throw new ForbiddenException({ code: "market.forbidden" });
    }
    await this.prisma.listing.update({
      where: { publicId },
      data: { status: "active", approvedAt: new Date() },
    });
  }

  async toggleFavorite(auth: RequestAuth, publicId: string): Promise<{ favorited: boolean }> {
    const listing = await this.prisma.listing.findUnique({ where: { publicId } });
    if (!listing || listing.status !== "active")
      throw new NotFoundException({ code: "market.not_found" });
    const existing = await this.prisma.listingFavorite.findUnique({
      where: { listingId_userId: { listingId: listing.id, userId: auth.user.id } },
    });
    if (existing) {
      await this.prisma.listingFavorite.delete({
        where: { listingId_userId: { listingId: listing.id, userId: auth.user.id } },
      });
      return { favorited: false };
    }
    await this.prisma.listingFavorite.create({
      data: { listingId: listing.id, userId: auth.user.id },
    });
    return { favorited: true };
  }

  async contact(auth: RequestAuth, publicId: string): Promise<{ conversationId: string }> {
    const listing = await this.prisma.listing.findUnique({ where: { publicId } });
    if (!listing || listing.status !== "active")
      throw new NotFoundException({ code: "market.not_found" });
    if (listing.sellerId === auth.user.id)
      throw new BadRequestException({ code: "market.self_contact" });
    const dmKey = [auth.user.id, listing.sellerId].sort().join(":");
    const existing = await this.prisma.conversation.findUnique({ where: { dmKey } });
    if (existing) return { conversationId: existing.id };
    const conversation = await this.prisma.conversation.create({
      data: {
        id: uuidv7(),
        kind: "dm",
        dmKey,
        title: listing.title,
        members: {
          create: [
            { userId: auth.user.id, role: "member" },
            { userId: listing.sellerId, role: "member" },
          ],
        },
      },
    });
    return { conversationId: conversation.id };
  }

  private toSummary(
    listing: {
      id: string;
      publicId: string;
      title: string;
      kind: string;
      priceMinor: number | null;
      condition: string;
      city: string | null;
      status: string;
      createdAt: Date;
      expiresAt: Date;
      images: unknown;
      category: { slug: string; nameTr: string; nameEn: string };
      seller: { username: string; displayName: string };
    },
    isFavorite: boolean,
  ): ListingSummary {
    const images = Array.isArray(listing.images) ? (listing.images as string[]) : [];
    return {
      id: listing.id,
      publicId: listing.publicId,
      title: listing.title,
      kind: listing.kind as ListingSummary["kind"],
      priceMinor: listing.priceMinor,
      condition: listing.condition as ListingSummary["condition"],
      city: listing.city,
      category: { slug: listing.category.slug, name: listing.category.nameTr },
      seller: listing.seller,
      imageUrl: images[0] ?? null,
      status: listing.status as ListingSummary["status"],
      createdAt: listing.createdAt.toISOString(),
      expiresAt: listing.expiresAt.toISOString(),
      isFavorite,
    };
  }
}
