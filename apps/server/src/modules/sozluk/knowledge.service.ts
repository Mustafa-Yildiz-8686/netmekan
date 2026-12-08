import { Injectable, Logger } from "@nestjs/common";
import type { KnowledgePanel, KnowledgeSummary } from "@netmekan/contracts";
import { isLocale, type Locale } from "@netmekan/i18n";
import { PrismaService } from "../../core/database/prisma.service.js";
import { SafeHttpClient } from "../../core/http/safe-http.client.js";

const DAY_MS = 24 * 60 * 60 * 1_000;

interface WikipediaPayload {
  title: string;
  extract: string;
  content_urls?: { desktop?: { page?: string } };
  thumbnail?: { source?: string };
}

@Injectable()
export class KnowledgeService {
  private readonly logger = new Logger(KnowledgeService.name);

  constructor(
    private readonly http: SafeHttpClient,
    private readonly prisma: PrismaService,
  ) {}

  async wikipedia(term: string, lang: string): Promise<KnowledgeSummary | null> {
    const locale: Locale = isLocale(lang) ? lang : "tr";
    const key = `wiki:${locale}:${term.trim().toLocaleLowerCase("en-US").slice(0, 120)}`;
    const cached = await this.readCache<KnowledgeSummary | false>(key);
    if (cached !== undefined) return cached === false ? null : cached;

    const summary = await this.fetchWikipedia(term, locale);
    await this.writeCache(key, summary ?? false, summary ? DAY_MS : 60 * 60 * 1_000);
    return summary;
  }

  async panel(_topicId: string, title: string): Promise<KnowledgePanel> {
    const tr = await this.wikipedia(title, "tr");
    const summary = tr ?? (await this.wikipedia(title, "en"));
    return {
      wikipedia: summary,
      urbanUrl: `https://www.urbandictionary.com/define.php?term=${encodeURIComponent(title)}`,
    };
  }

  private async fetchWikipedia(term: string, lang: Locale): Promise<KnowledgeSummary | null> {
    const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(term)}`;
    try {
      const response = await this.http.fetch(url, {
        timeoutMs: 4_000,
        maxBytes: 256 * 1024,
        headers: { accept: "application/json" },
      });
      if (response.status === 404) return null;
      if (response.status < 200 || response.status >= 300) return null;
      const payload = JSON.parse(response.text) as WikipediaPayload;
      if (!payload.extract || !payload.content_urls?.desktop?.page) return null;
      return {
        title: payload.title,
        extract: payload.extract.slice(0, 600),
        url: payload.content_urls.desktop.page,
        thumbnailUrl: payload.thumbnail?.source ?? null,
        lang,
        licence: "CC BY-SA 4.0",
      };
    } catch (error: unknown) {
      this.logger.warn(
        `Wikipedia lookup failed for ${lang}:${term}: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
      return null;
    }
  }

  private async readCache<T>(key: string): Promise<T | undefined> {
    const row = await this.prisma.knowledgeCache.findUnique({ where: { key } });
    if (!row || row.expiresAt <= new Date()) return undefined;
    return row.payload as T;
  }

  private async writeCache(key: string, payload: unknown, ttlMs: number): Promise<void> {
    await this.prisma.knowledgeCache.upsert({
      where: { key },
      create: { key, payload: payload as object, expiresAt: new Date(Date.now() + ttlMs) },
      update: { payload: payload as object, expiresAt: new Date(Date.now() + ttlMs) },
    });
  }
}
