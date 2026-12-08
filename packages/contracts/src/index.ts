/**
 * Shared API contracts.
 *
 * These schemas are the single source of truth for request/response shapes.
 * The server validates with them (security boundary) and the web app may use
 * the same schema for early feedback (UX only).
 */
import { z } from "zod";

export * from "./auth";
export * from "./profiles";
export * from "./forum";
export * from "./notifications";
export * from "./moderation";
export * from "./chat";
export * from "./news";
export * from "./sozluk";
export * from "./polls";
export * from "./games";
export * from "./matches";
export * from "./learn";
export * from "./events";
export * from "./market";
export * from "./cinema";
export * from "./ai";
export * from "./push";

export const ServiceNameSchema = z.enum(["api", "realtime", "worker"]);
export type ServiceName = z.infer<typeof ServiceNameSchema>;

/** Liveness response. Cheap: must not touch the database or network. */
export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  service: ServiceNameSchema,
  version: z.string().min(1),
  uptimeSeconds: z.number().nonnegative(),
  time: z.iso.datetime(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const DependencyStateSchema = z.enum(["up", "down"]);
export type DependencyState = z.infer<typeof DependencyStateSchema>;

export const DependencyCheckSchema = z.object({
  status: DependencyStateSchema,
  latencyMs: z.number().nonnegative().nullable(),
  error: z.string().optional(),
});
export type DependencyCheck = z.infer<typeof DependencyCheckSchema>;

/** Readiness response. Checks dependencies required to serve traffic. */
export const ReadyResponseSchema = z.object({
  status: z.enum(["ready", "degraded"]),
  service: ServiceNameSchema,
  checks: z.object({
    database: DependencyCheckSchema,
    valkey: DependencyCheckSchema,
  }),
  version: z.string().min(1),
  time: z.iso.datetime(),
});
export type ReadyResponse = z.infer<typeof ReadyResponseSchema>;

/** RFC 9457 Problem Details, used by every API error response. */
export const ProblemDetailsSchema = z.object({
  type: z.string().min(1),
  title: z.string().min(1),
  status: z.number().int().min(400).max(599),
  detail: z.string().optional(),
  instance: z.string().optional(),
  code: z.string().optional(),
  requestId: z.string().optional(),
  errors: z
    .array(
      z.object({
        path: z.string(),
        message: z.string(),
      }),
    )
    .optional(),
});
export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;
