import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  CinemaList,
  CinemaTitleDetail,
  CreateParty,
  PartyControl,
  PartyState,
  PartyView,
  VideoSourceView,
} from "@netmekan/contracts";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import type { RequestAuth } from "../auth/auth.types.js";

const ALLOWED = new Set(["youtube", "archive_org", "hls"]);

@Injectable()
export class CinemaService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: string): Promise<CinemaList> {
    const titles = await this.prisma.cinemaTitle.findMany({
      where: q ? { title: { contains: q, mode: "insensitive" } } : {},
      include: { _count: { select: { sources: true } } },
      orderBy: [{ year: "desc" }],
      take: 50,
    });
    return { items: titles.map((title) => this.toTitle(title, title._count.sources)) };
  }

  async detail(slug: string): Promise<CinemaTitleDetail> {
    const title = await this.prisma.cinemaTitle.findUnique({
      where: { slug },
      include: {
        sources: { where: { isEnabled: true } },
        _count: { select: { sources: true } },
        parties: { where: { status: { in: ["scheduled", "live"] } }, include: { host: true } },
      },
    });
    if (!title) throw new NotFoundException({ code: "cinema.not_found" });
    return {
      title: this.toTitle(title, title._count.sources),
      sources: title.sources.map((source) => this.toSource(source)),
      parties: title.parties.map((party) => ({
        publicId: party.publicId,
        host: party.host.username,
        status: party.status,
      })),
    };
  }

  async createParty(auth: RequestAuth, input: CreateParty): Promise<PartyView> {
    const source = await this.prisma.videoSource.findUnique({
      where: { id: input.sourceId },
      include: { title: true },
    });
    if (
      !source ||
      source.titleId !== input.titleId ||
      !source.isEnabled ||
      !ALLOWED.has(source.provider)
    ) {
      throw new BadRequestException({ code: "cinema.invalid_source" });
    }
    const party = await this.prisma.watchParty.create({
      data: {
        id: uuidv7(),
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        titleId: source.titleId,
        sourceId: source.id,
        hostId: auth.user.id,
        isPublic: input.isPublic,
        status: "live",
        state: { playing: false, position: 0, rate: 1, updatedAt: new Date().toISOString() },
        members: { create: { userId: auth.user.id } },
      },
      include: { title: true, source: true, host: true, _count: { select: { members: true } } },
    });
    return this.toParty(party, auth.user.id);
  }

  async party(auth: RequestAuth | null, publicId: string): Promise<PartyView> {
    const party = await this.findParty(publicId);
    return this.toParty(party, auth?.user.id ?? null);
  }

  async join(auth: RequestAuth, publicId: string): Promise<PartyView> {
    const party = await this.findParty(publicId);
    if (!party.isPublic && party.hostId !== auth.user.id) {
      const member = await this.prisma.watchPartyMember.findUnique({
        where: { partyId_userId: { partyId: party.id, userId: auth.user.id } },
      });
      if (!member) throw new ForbiddenException({ code: "cinema.private_party" });
    }
    await this.prisma.watchPartyMember.upsert({
      where: { partyId_userId: { partyId: party.id, userId: auth.user.id } },
      create: { partyId: party.id, userId: auth.user.id },
      update: {},
    });
    const updated = await this.findParty(publicId);
    return this.toParty(updated, auth.user.id);
  }

  async control(auth: RequestAuth, publicId: string, input: PartyControl): Promise<PartyView> {
    const party = await this.findParty(publicId);
    if (party.hostId !== auth.user.id) throw new ForbiddenException({ code: "cinema.not_host" });
    const current = party.state as unknown as PartyState;
    const now = new Date();
    const position =
      input.action === "seek" ? (input.position ?? current.position) : current.position;
    const state: PartyState = {
      playing:
        input.action === "play"
          ? true
          : input.action === "pause"
            ? false
            : input.action === "end"
              ? false
              : current.playing,
      position,
      rate: input.action === "rate" ? (input.rate ?? current.rate) : current.rate,
      updatedAt: now.toISOString(),
    };
    const updated = await this.prisma.watchParty.update({
      where: { id: party.id },
      data: { state: state as object, ...(input.action === "end" ? { status: "ended" } : {}) },
      include: { title: true, source: true, host: true, _count: { select: { members: true } } },
    });
    return this.toParty(updated, auth.user.id);
  }

  private async findParty(publicId: string) {
    const party = await this.prisma.watchParty.findUnique({
      where: { publicId },
      include: { title: true, source: true, host: true, _count: { select: { members: true } } },
    });
    if (!party) throw new NotFoundException({ code: "cinema.party_not_found" });
    return party;
  }

  private toTitle(
    title: {
      id: string;
      publicId: string;
      slug: string;
      title: string;
      originalTitle: string;
      year: number | null;
      overview: string;
      posterUrl: string | null;
      genres: string[];
    },
    sourceCount: number,
  ) {
    return {
      id: title.id,
      publicId: title.publicId,
      slug: title.slug,
      title: title.title,
      originalTitle: title.originalTitle,
      year: title.year,
      overview: title.overview,
      posterUrl: title.posterUrl,
      genres: title.genres,
      sourceCount,
    };
  }

  private toSource(source: {
    id: string;
    provider: string;
    kind: string;
    licence: string | null;
    externalId: string;
  }): VideoSourceView {
    return {
      id: source.id,
      provider: source.provider as VideoSourceView["provider"],
      kind: source.kind as VideoSourceView["kind"],
      licence: source.licence,
      embedUrl:
        source.provider === "youtube"
          ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(source.externalId)}`
          : source.provider === "archive_org"
            ? `https://archive.org/embed/${encodeURIComponent(source.externalId)}`
            : source.externalId,
    };
  }

  private toParty(
    party: {
      id: string;
      publicId: string;
      hostId: string;
      status: string;
      isPublic: boolean;
      state: unknown;
      title: { slug: string; title: string };
      source: {
        id: string;
        provider: string;
        kind: string;
        licence: string | null;
        externalId: string;
      };
      host: { username: string; displayName: string };
      _count: { members: number };
    },
    viewerId: string | null,
  ): PartyView {
    return {
      id: party.id,
      publicId: party.publicId,
      title: { slug: party.title.slug, title: party.title.title },
      source: this.toSource(party.source),
      host: { username: party.host.username, displayName: party.host.displayName },
      status: party.status as PartyView["status"],
      isPublic: party.isPublic,
      state: party.state as PartyState,
      members: party._count.members,
      isHost: viewerId === party.hostId,
      serverTime: new Date().toISOString(),
    };
  }
}
