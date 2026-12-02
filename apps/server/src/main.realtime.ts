import "reflect-metadata";
import "./core/config/load-env.js";
import type { LoggerService } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { ProblemDetailsFilter } from "./common/problem-details.filter.js";
import { AppConfigService } from "./core/config/app-config.service.js";
import { RealtimeModule } from "./realtime/realtime.module.js";

process.env.SERVICE_NAME = "realtime";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(RealtimeModule, { bufferLogs: true });

  const logger = app.get(Logger);
  const nestLogger = logger as unknown as LoggerService;
  app.useLogger(nestLogger);

  const config = app.get(AppConfigService);
  app.useGlobalFilters(new ProblemDetailsFilter(nestLogger));
  app.enableShutdownHooks();

  await app.listen(config.realtimePort, "0.0.0.0");
  logger.log(`Realtime listening on http://localhost:${config.realtimePort}/ws`);
}

bootstrap().catch((error: unknown) => {
  console.error("Realtime process failed to start:", error);
  process.exitCode = 1;
});
