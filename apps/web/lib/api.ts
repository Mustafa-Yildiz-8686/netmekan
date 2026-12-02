import type { ZodType } from "zod";

const API_INTERNAL_URL = process.env.API_INTERNAL_URL ?? "http://localhost:4000";
const REQUEST_TIMEOUT_MS = 3_000;

export interface ApiResult<T> {
  /** The HTTP request reached the API process at all. */
  reachable: boolean;
  /** The API answered with a 2xx status. */
  ok: boolean;
  status?: number;
  data?: T;
  error?: string;
}

/**
 * Server-side API call. The web app never talks to the database directly
 * (architecture decision D3); every read goes through the NestJS API.
 */
export async function fetchApi<T>(path: string, schema: ZodType<T>): Promise<ApiResult<T>> {
  try {
    const response = await fetch(new URL(path, API_INTERNAL_URL), {
      cache: "no-store",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const json: unknown = await response.json();
    const parsed = schema.safeParse(json);

    if (!parsed.success) {
      return {
        reachable: true,
        ok: false,
        status: response.status,
        error: "API returned an unexpected response shape",
      };
    }

    return {
      reachable: true,
      ok: response.ok,
      status: response.status,
      data: parsed.data,
    };
  } catch (error: unknown) {
    return {
      reachable: false,
      ok: false,
      error: error instanceof Error ? error.message : "Unknown network error",
    };
  }
}
