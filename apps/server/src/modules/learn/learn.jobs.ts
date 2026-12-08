import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { PrismaService } from "../../core/database/prisma.service.js";
import { SafeHttpClient } from "../../core/http/safe-http.client.js";

const DAY_MS = 24 * 60 * 60 * 1_000;

@Injectable()
export class LearnLinkChecker implements OnModuleInit {
  private readonly logger = new Logger(LearnLinkChecker.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly http: SafeHttpClient,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.check(), DAY_MS);
    this.timer.unref();
    setTimeout(() => void this.check(), 90_000).unref();
  }

  async check(): Promise<void> {
    const courses = await this.prisma.course.findMany({
      where: { isPublished: true, kind: "external", externalUrl: { not: null } },
    });
    for (const course of courses) {
      if (!course.externalUrl) continue;
      let status: "ok" | "dead";
      try {
        const response = await this.http.fetch(course.externalUrl, {
          timeoutMs: 8_000,
          maxBytes: 64 * 1024,
          headers: { accept: "text/html" },
        });
        status = response.status < 400 ? "ok" : "dead";
      } catch {
        status = "dead";
      }
      await this.prisma.course.update({
        where: { id: course.id },
        data: { linkStatus: status, lastCheckedAt: new Date() },
      });
    }
    this.logger.log(`Checked ${courses.length} external course links`);
  }
}
