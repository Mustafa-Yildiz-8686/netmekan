import { Controller, Get, Headers, Res, UnauthorizedException } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import { PrismaService } from "../database/prisma.service.js";
import { Public } from "../security/auth.decorators.js";

@Controller()
export class MetricsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get("metrics")
  async metrics(
    @Headers("authorization") authorization: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<string> {
    const token = process.env.METRICS_TOKEN;
    if (token && authorization !== `Bearer ${token}`) {
      throw new UnauthorizedException({ code: "metrics.unauthorized" });
    }

    const [users, threads, posts, reports, outbox, sanctions] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.thread.count({ where: { deletedAt: null } }),
      this.prisma.post.count({ where: { deletedAt: null } }),
      this.prisma.report.count({ where: { status: { in: ["open", "triaged"] } } }),
      this.prisma.outboxEvent.count({ where: { publishedAt: null } }),
      this.prisma.sanction.count({
        where: {
          revokedAt: null,
          type: { in: ["mute", "suspension", "ban"] },
          OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
        },
      }),
    ]);

    const lines = [
      "# HELP netmekan_users_total Registered users",
      "# TYPE netmekan_users_total gauge",
      `netmekan_users_total ${users}`,
      "# HELP netmekan_threads_total Visible threads",
      "# TYPE netmekan_threads_total gauge",
      `netmekan_threads_total ${threads}`,
      "# HELP netmekan_posts_total Visible posts",
      "# TYPE netmekan_posts_total gauge",
      `netmekan_posts_total ${posts}`,
      "# HELP netmekan_reports_open Open reports",
      "# TYPE netmekan_reports_open gauge",
      `netmekan_reports_open ${reports}`,
      "# HELP netmekan_outbox_unpublished Unpublished outbox rows",
      "# TYPE netmekan_outbox_unpublished gauge",
      `netmekan_outbox_unpublished ${outbox}`,
      "# HELP netmekan_sanctions_active Active sanctions",
      "# TYPE netmekan_sanctions_active gauge",
      `netmekan_sanctions_active ${sanctions}`,
      "# HELP netmekan_process_uptime_seconds Process uptime",
      "# TYPE netmekan_process_uptime_seconds gauge",
      `netmekan_process_uptime_seconds ${Math.round(process.uptime())}`,
      "",
    ];

    reply.header("content-type", "text/plain; version=0.0.4; charset=utf-8");
    reply.header("cache-control", "no-store");
    return lines.join("\n");
  }
}
