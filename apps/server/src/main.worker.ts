import "reflect-metadata";
import "./core/config/load-env.js";
import type { LoggerService } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { WorkerModule } from "./worker.module.js";

process.env.SERVICE_NAME = "worker";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  const logger = app.get(Logger);
  app.useLogger(logger as unknown as LoggerService);
  app.enableShutdownHooks();
  logger.log("Worker started");
}

bootstrap().catch((error: unknown) => {
  console.error("Worker failed to start:", error);
  process.exitCode = 1;
});
