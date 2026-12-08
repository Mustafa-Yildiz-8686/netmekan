import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  CreateEvent,
  CreateClub,
  EventDetail,
  EventList,
  EventSummary,
  GroupList,
  GroupSummary,
  RsvpInput,
} from "@netmekan/contracts";
import { markdownToPlainText, renderMarkdown } from "@netmekan/markdown";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import type { RequestAuth } from "../auth/auth.types.js";

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(auth: RequestAuth | null): Promise<EventList> {
    const events = await this.prisma.event.findMany({
      where: { visibility: { in: ["public", "members"] } },
      include: {
        organizer: { select: { username: true, displayName: true } },
        group: { select: { slug: true, name: true } },
        rsvps: { where: { status: "going" }, select: { userId: true } },
        _count: { select: { rsvps: true } },
      },
      orderBy: { startsAt: "asc" },
      take: 100,
    });
    return { items: events.map((event) => this.toSummary(event, auth?.user.id ?? null)) };
  }

  async detail(auth: RequestAuth | null, publicId: string): Promise<EventDetail> {
    const event = await this.prisma.event.findUnique({
      where: { publicId },
      include: {
        organizer: { select: { username: true, displayName: true } },
        group: { select: { slug: true, name: true } },
        rsvps: { where: { status: "going" }, select: { userId: true } },
        _count: { select: { rsvps: true } },
      },
    });
    if (!event) throw new NotFoundException({ code: "event.not_found" });
    const myStatus = auth
      ? ((
          await this.prisma.eventRsvp.findUnique({
            where: { eventId_userId: { eventId: event.id, userId: auth.user.id } },
            select: { status: true },
          })
        )?.status ?? null)
      : null;
    const isGoing = myStatus === "going";
    const onlineUrlVisible = Boolean(
      isGoing && event.onlineUrl && Date.now() >= event.startsAt.getTime() - 15 * 60 * 1_000,
    );
    return {
      event: this.toSummary(event, auth?.user.id ?? null, myStatus),
      descriptionHtml: renderMarkdown(event.description),
      isGoing,
      onlineUrlVisible,
    };
  }

  async create(auth: RequestAuth, input: CreateEvent): Promise<EventSummary> {
    if (auth.user.trustLevel < 1) {
      throw new ForbiddenException({ code: "event.trust" });
    }
    if (input.groupId) {
      const membership = await this.prisma.groupMember.findUnique({
        where: { groupId_userId: { groupId: input.groupId, userId: auth.user.id } },
      });
      if (!membership) throw new ForbiddenException({ code: "event.group_forbidden" });
    }
    const event = await this.prisma.event.create({
      data: {
        id: uuidv7(),
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        title: input.title,
        description: input.description,
        kind: input.kind,
        startsAt: new Date(input.startsAt),
        endsAt: input.endsAt ? new Date(input.endsAt) : null,
        timezone: input.timezone,
        city: input.city,
        venue: input.venue,
        onlineUrl: input.onlineUrl,
        capacity: input.capacity,
        groupId: input.groupId,
        rrule: input.rrule,
        organizerId: auth.user.id,
      },
      include: {
        organizer: { select: { username: true, displayName: true } },
        group: { select: { slug: true, name: true } },
        rsvps: { where: { status: "going" }, select: { userId: true } },
        _count: { select: { rsvps: true } },
      },
    });
    return this.toSummary(event, auth.user.id);
  }

  async rsvp(auth: RequestAuth, publicId: string, input: RsvpInput): Promise<EventSummary> {
    const event = await this.prisma.event.findUnique({
      where: { publicId },
      include: { rsvps: true, _count: { select: { rsvps: true } } },
    });
    if (!event) throw new NotFoundException({ code: "event.not_found" });
    const goingCount = event.rsvps.filter((rsvp) => rsvp.status === "going").length;
    const full = event.capacity !== null && goingCount >= event.capacity;
    const status = input.status === "going" && full ? "waitlist" : input.status;
    await this.prisma.eventRsvp.upsert({
      where: { eventId_userId: { eventId: event.id, userId: auth.user.id } },
      create: { eventId: event.id, userId: auth.user.id, status },
      update: { status },
    });
    if (input.status === "not_going") {
      const next = await this.prisma.eventRsvp.findFirst({
        where: { eventId: event.id, status: "waitlist" },
        orderBy: { createdAt: "asc" },
      });
      if (next) {
        await this.prisma.eventRsvp.update({
          where: { eventId_userId: { eventId: event.id, userId: next.userId } },
          data: { status: "going" },
        });
      }
    }
    return this.detail(auth, publicId).then((detail) => detail.event);
  }

  async listGroups(auth: RequestAuth | null): Promise<GroupList> {
    const groups = await this.prisma.group.findMany({
      where: { visibility: { not: "secret" } },
      include: {
        _count: { select: { members: true } },
        members: auth ? { where: { userId: auth.user.id }, select: { role: true } } : false,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    return { items: groups.map((group) => this.toGroup(group, auth?.user.id ?? null)) };
  }

  async createGroup(auth: RequestAuth, input: CreateClub): Promise<GroupSummary> {
    if (auth.user.trustLevel < 1) throw new ForbiddenException({ code: "group.trust" });
    const owned = await this.prisma.group.count({ where: { ownerId: auth.user.id } });
    if (owned >= 3) throw new BadRequestException({ code: "group.limit" });
    const existing = await this.prisma.group.findUnique({ where: { slug: input.slug } });
    if (existing) throw new BadRequestException({ code: "group.slug_taken" });
    const group = await this.prisma.group.create({
      data: {
        id: uuidv7(),
        publicId: uuidv7().replaceAll("-", "").slice(0, 12),
        slug: input.slug,
        name: input.name,
        description: input.description,
        category: input.category,
        visibility: input.visibility,
        joinPolicy: input.joinPolicy,
        ownerId: auth.user.id,
        members: { create: { userId: auth.user.id, role: "owner" } },
      },
      include: {
        _count: { select: { members: true } },
        members: { where: { userId: auth.user.id }, select: { role: true } },
      },
    });
    return this.toGroup(group, auth.user.id);
  }

  async joinGroup(auth: RequestAuth, slug: string): Promise<GroupSummary> {
    const group = await this.prisma.group.findUnique({
      where: { slug },
      include: {
        _count: { select: { members: true } },
        members: { where: { userId: auth.user.id }, select: { role: true } },
      },
    });
    if (!group || group.visibility === "secret") {
      throw new NotFoundException({ code: "group.not_found" });
    }
    if (group.members.length > 0) return this.toGroup(group, auth.user.id);
    if (group.joinPolicy === "open") {
      await this.prisma.groupMember.create({ data: { groupId: group.id, userId: auth.user.id } });
    } else {
      await this.prisma.groupJoinRequest.upsert({
        where: {
          groupId_userId_status: { groupId: group.id, userId: auth.user.id, status: "pending" },
        },
        create: { id: uuidv7(), groupId: group.id, userId: auth.user.id },
        update: {},
      });
    }
    const updated = await this.prisma.group.findUniqueOrThrow({
      where: { id: group.id },
      include: {
        _count: { select: { members: true } },
        members: { where: { userId: auth.user.id }, select: { role: true } },
      },
    });
    return this.toGroup(updated, auth.user.id);
  }

  async groupDetail(auth: RequestAuth | null, slug: string): Promise<GroupSummary> {
    const group = await this.prisma.group.findUnique({
      where: { slug },
      include: {
        _count: { select: { members: true } },
        members: auth ? { where: { userId: auth.user.id }, select: { role: true } } : false,
      },
    });
    if (!group) throw new NotFoundException({ code: "group.not_found" });
    if (group.visibility === "secret" && (group.members?.length ?? 0) === 0) {
      throw new NotFoundException({ code: "group.not_found" });
    }
    return this.toGroup(group, auth?.user.id ?? null);
  }

  ics(event: {
    publicId: string;
    title: string;
    startsAt: Date;
    endsAt: Date | null;
    description: string;
  }): string {
    const format = (date: Date) =>
      date
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d{3}/, "");
    const end = event.endsAt ?? new Date(event.startsAt.getTime() + 60 * 60 * 1_000);
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//netmekan//events//TR",
      "BEGIN:VEVENT",
      `UID:${event.publicId}@netmekan`,
      `DTSTAMP:${format(new Date())}`,
      `DTSTART:${format(event.startsAt)}`,
      `DTEND:${format(end)}`,
      `SUMMARY:${event.title.replace(/[\n,]/g, " ")}`,
      `DESCRIPTION:${markdownToPlainText(event.description).replace(/[\n,]/g, " ").slice(0, 500)}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
  }

  private toSummary(
    event: {
      id: string;
      publicId: string;
      title: string;
      kind: string;
      startsAt: Date;
      endsAt: Date | null;
      timezone: string;
      city: string | null;
      venue: string | null;
      capacity: number | null;
      onlineUrl: string | null;
      organizer: { username: string; displayName: string };
      group: { slug: string; name: string } | null;
      rsvps: Array<{ userId: string }>;
    },
    viewerId: string | null,
    myStatus?: string | null,
  ): EventSummary {
    const status =
      myStatus ??
      (viewerId && event.rsvps.some((rsvp) => rsvp.userId === viewerId) ? "going" : null);
    return {
      id: event.id,
      publicId: event.publicId,
      title: event.title,
      kind: event.kind as EventSummary["kind"],
      startsAt: event.startsAt.toISOString(),
      endsAt: event.endsAt?.toISOString() ?? null,
      timezone: event.timezone,
      city: event.city,
      venue: event.venue,
      capacity: event.capacity,
      goingCount: event.rsvps.length,
      myStatus: status as EventSummary["myStatus"],
      organizer: event.organizer,
      group: event.group,
      // The online link is never included here; the detail endpoint gates it.
      onlineUrl:
        status === "going" &&
        event.onlineUrl &&
        Date.now() >= event.startsAt.getTime() - 15 * 60 * 1_000
          ? event.onlineUrl
          : null,
    };
  }

  private toGroup(
    group: {
      id: string;
      publicId: string;
      slug: string;
      name: string;
      description: string;
      category: string | null;
      visibility: string;
      joinPolicy: string;
      _count: { members: number };
      members?: Array<{ role: string }>;
    },
    _viewerId: string | null,
  ): GroupSummary {
    return {
      id: group.id,
      publicId: group.publicId,
      slug: group.slug,
      name: group.name,
      description: group.description,
      category: group.category,
      visibility: group.visibility as GroupSummary["visibility"],
      joinPolicy: group.joinPolicy as GroupSummary["joinPolicy"],
      memberCount: group._count.members,
      isMember: (group.members?.length ?? 0) > 0,
      role: (group.members?.[0]?.role as GroupSummary["role"]) ?? null,
    };
  }
}
