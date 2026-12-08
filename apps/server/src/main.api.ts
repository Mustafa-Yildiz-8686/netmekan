import "reflect-metadata";
import "./core/config/load-env.js";
import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import { RequestMethod, type LoggerService } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import fastifyCookie from "@fastify/cookie";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { Logger } from "nestjs-pino";
import { AppModule } from "./app.module.js";
import { ProblemDetailsFilter } from "./common/problem-details.filter.js";
import { AppConfigService } from "./core/config/app-config.service.js";

process.env.SERVICE_NAME = "api";

async function bootstrap(): Promise<void> {
  const adapter = new FastifyAdapter({
    trustProxy: true,
    bodyLimit: 1024 * 1024,
    requestIdHeader: "x-request-id",
    genReqId: (request: IncomingMessage) => {
      const incoming = request.headers["x-request-id"];
      return typeof incoming === "string" && incoming.length > 0 ? incoming : randomUUID();
    },
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    bufferLogs: true,
  });

  const logger = app.get(Logger);
  const nestLogger = logger as unknown as LoggerService;
  app.useLogger(nestLogger);

  const config = app.get(AppConfigService);

  await app.register(fastifyCookie);

  app.setGlobalPrefix("api/v1", {
    exclude: [
      { path: "healthz", method: RequestMethod.GET },
      { path: "readyz", method: RequestMethod.GET },
    ],
  });
  app.useGlobalFilters(new ProblemDetailsFilter(nestLogger));
  app.enableShutdownHooks();

  const server = app.getHttpAdapter().getInstance();
  server.addContentTypeParser(
    ["application/csp-report", "application/reports+json"],
    { parseAs: "string" },
    (_request, body, done) => {
      try {
        const text = typeof body === "string" ? body : body.toString("utf8");
        done(null, JSON.parse(text));
      } catch {
        done(null, {});
      }
    },
  );
  server.addHook("onRequest", async (request, reply) => {
    reply.header("x-request-id", request.id);
  });
  server.addHook("onSend", async (_request, reply) => {
    reply.header("x-content-type-options", "nosniff");
    reply.header("referrer-policy", "strict-origin-when-cross-origin");
    reply.header("x-frame-options", "DENY");
    reply.header("permissions-policy", "camera=(), microphone=(), geolocation=()");
    reply.header("cross-origin-opener-policy", "same-origin");
  });

  app.enableShutdownHooks();
  await app.listen({ port: config.apiPort, host: "0.0.0.0" });
  logger.log(`API listening on http://localhost:${config.apiPort}`);
}

bootstrap().catch((error: unknown) => {
  console.error("API failed to start:", error);
  process.exitCode = 1;
});
