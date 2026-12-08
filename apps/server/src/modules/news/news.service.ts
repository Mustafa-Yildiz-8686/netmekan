import { Injectable } from "@nestjs/common";
import type { NewsItemView, NewsListResponse, NewsSourceView } from "@netmekan/contracts";
import { createHash } from "node:crypto";
import { XMLParser } from "fast-xml-parser";
import { uuidv7 } from "../../common/uuid.js";
import { PrismaService } from "../../core/database/prisma.service.js";
import { SafeHttpClient } from "../../core/http/safe-http.client.js";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  cdataPropName: "__cdata",
  trimValues: true,
});

function text(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (record.__cdata) return text(record.__cdata);
    if (record["#text"]) return text(record["#text"]);
  }
  return "";
}

function linkOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    const alternate = value.find((entry) => {
      if (typeof entry === "object" && entry)
        return (entry as { "@_rel"?: string })["@_rel"] === "alternate";
      return true;
    });
    return linkOf(alternate ?? value[0]);
  }
  if (typeof value === "object" && value) {
    const record = value as Record<string, unknown>;
    return String(record["@_href"] ?? record["#text"] ?? "");
  }
  return "";
}

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

@Injectable()
export class NewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly http: SafeHttpClient,
  ) {}

  async list(input: {
    cursor?: string;
    limit: number;
    category?: string;
  }): Promise<NewsListResponse> {
    const items = await this.prisma.newsItem.findMany({
      where: input.category ? { category: input.category } : {},
      include: { source: true },
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      take: input.limit + 1,
      ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
    });
    const hasMore = items.length > input.limit;
    const page = hasMore ? items.slice(0, input.limit) : items;
    return {
      items: page.map((item) => this.toView(item, item.source)),
      nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async get(publicId: string): Promise<NewsItemView | null> {
    const item = await this.prisma.newsItem.findUnique({
      where: { publicId },
      include: { source: true },
    });
    return item ? this.toView(item, item.source) : null;
  }

  async sources(): Promise<NewsSourceView[]> {
    const sources = await this.prisma.newsSource.findMany({ orderBy: { name: "asc" } });
    return sources.map((source) => ({
      id: source.id,
      name: source.name,
      url: source.url,
      siteUrl: source.siteUrl,
      category: source.category,
      lang: source.lang,
      isActive: source.isActive,
      lastFetchedAt: source.lastFetchedAt?.toISOString() ?? null,
      errorCount: source.errorCount,
      lastError: source.lastError,
    }));
  }

  async createSource(input: {
    name: string;
    url: string;
    siteUrl?: string;
    category?: string;
    lang?: string;
  }): Promise<NewsSourceView> {
    const source = await this.prisma.newsSource.create({
      data: {
        id: uuidv7(),
        name: input.name,
        url: input.url,
        siteUrl: input.siteUrl,
        category: input.category,
        lang: input.lang ?? "tr",
      },
    });
    return {
      id: source.id,
      name: source.name,
      url: source.url,
      siteUrl: source.siteUrl,
      category: source.category,
      lang: source.lang,
      isActive: source.isActive,
      lastFetchedAt: null,
      errorCount: 0,
      lastError: null,
    };
  }

  async refreshAll(): Promise<number> {
    const sources = await this.prisma.newsSource.findMany({ where: { isActive: true } });
    let count = 0;
    for (const source of sources) {
      count += await this.refreshSource(source.id);
    }
    return count;
  }

  async refreshSource(sourceId: string): Promise<number> {
    const source = await this.prisma.newsSource.findUnique({ where: { id: sourceId } });
    if (!source) return 0;
    try {
      const response = await this.http.fetch(source.url, {
        timeoutMs: 10_000,
        maxBytes: 1024 * 1024,
        headers: { accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
      });
      if (response.status < 200 || response.status >= 300)
        throw new Error(`HTTP ${response.status}`);
      const parsed = parser.parse(response.text) as Record<string, unknown>;
      const rss = parsed.rss as Record<string, unknown> | undefined;
      const channel = rss?.channel as Record<string, unknown> | undefined;
      const feed = parsed.feed as Record<string, unknown> | undefined;
      const rawItems = (channel?.item ?? feed?.entry ?? []) as unknown;
      const list = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
      let inserted = 0;
      for (const raw of list.slice(0, 50)) {
        const item = raw as Record<string, unknown>;
        const title = stripHtml(text(item.title));
        const url = linkOf(item.link) || linkOf(item.guid);
        if (!title || !url) continue;
        const publishedRaw = text(item.pubDate ?? item.published ?? item.updated);
        const publishedAt = publishedRaw ? new Date(publishedRaw) : new Date();
        if (Number.isNaN(publishedAt.getTime())) continue;
        const guid = text(item.guid ?? item.id) || url;
        const guidHash = createHash("sha256").update(`${source.id}:${guid}:${title}`).digest("hex");
        const summaryRaw =
          text(item.description) || text(item.summary) || text(item["content:encoded"]);
        const imageRaw =
          (item.enclosure as Record<string, unknown> | undefined)?.["@_url"] ??
          (item["media:content"] as Record<string, unknown> | undefined)?.["@_url"];
        await this.prisma.newsItem.upsert({
          where: { guidHash },
          create: {
            id: uuidv7(),
            publicId: uuidv7().replaceAll("-", "").slice(0, 12),
            sourceId: source.id,
            guidHash,
            url,
            title: title.slice(0, 300),
            summary: summaryRaw ? stripHtml(summaryRaw).slice(0, 800) : null,
            imageUrl: typeof imageRaw === "string" ? imageRaw : null,
            author: text(item.author ?? item["dc:creator"]) || null,
            publishedAt,
            lang: source.lang,
            category: source.category,
          },
          update: { title: title.slice(0, 300) },
        });
        inserted += 1;
      }
      await this.prisma.newsSource.update({
        where: { id: source.id },
        data: { lastFetchedAt: new Date(), errorCount: 0, lastError: null },
      });
      return inserted;
    } catch (error: unknown) {
      await this.prisma.newsSource.update({
        where: { id: source.id },
        data: {
          errorCount: { increment: 1 },
          lastError: error instanceof Error ? error.message.slice(0, 300) : "unknown",
        },
      });
      return 0;
    }
  }

  private toView(
    item: {
      id: string;
      publicId: string;
      title: string;
      summary: string | null;
      url: string;
      imageUrl: string | null;
      author: string | null;
      publishedAt: Date;
      lang: string;
      category: string | null;
    },
    source: { name: string; siteUrl: string | null },
  ): NewsItemView {
    return {
      id: item.id,
      publicId: item.publicId,
      title: item.title,
      summary: item.summary,
      url: item.url,
      imageUrl: item.imageUrl,
      author: item.author,
      source: { name: source.name, siteUrl: source.siteUrl },
      publishedAt: item.publishedAt.toISOString(),
      lang: item.lang,
      category: item.category,
    };
  }
}
