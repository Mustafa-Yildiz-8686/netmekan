import { randomUUID } from "node:crypto";
import { LoggerModule as PinoLoggerModule } from "nestjs-pino";
import pino from "pino";

const quietPaths = new Set(["/healthz", "/readyz"]);

/**
 * Structured JSON logs with a request id. Pretty output only in development;
 * production logs stay machine-readable for log shippers.
 */
export function createAppLoggerModule(service: string) {
  const isDevelopment = process.env.NODE_ENV !== "production";

  return PinoLoggerModule.forRoot({
    pinoHttp: {
      level: process.env.LOG_LEVEL ?? "info",
      base: { service },
      timestamp: pino.stdTimeFunctions.isoTime,
      genReqId: (req) => {
        const assigned = (req as { id?: string }).id;
        if (typeof assigned === "string" && assigned.length > 0) return assigned;
        const incoming = req.headers["x-request-id"];
        return typeof incoming === "string" && incoming.length > 0 ? incoming : randomUUID();
      },
      autoLogging: {
        ignore: (req) => {
          const url = req.url?.split("?")[0] ?? "";
          return quietPaths.has(url);
        },
      },
      redact: {
        paths: [
          "req.headers.authorization",
          "req.headers.cookie",
          "res.headers['set-cookie']",
          "*.password",
          "*.token",
          "*.secret",
        ],
        censor: "[redacted]",
      },
      transport: isDevelopment
        ? {
            target: "pino-pretty",
            options: {
              colorize: true,
              translateTime: "SYS:standard",
              singleLine: false,
              ignore: "pid,hostname",
            },
          }
        : undefined,
    },
  });
}
