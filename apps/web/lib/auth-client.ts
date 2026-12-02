"use client";

import { readCookie } from "@/lib/theme";

export interface ApiFailure {
  status: number;
  code?: string;
  message: string;
  errors?: Array<{ path: string; message: string }>;
}

type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiFailure };

interface ProblemBody {
  detail?: string;
  title?: string;
  code?: string;
  errors?: Array<{ path: string; message: string }>;
}

async function request<T>(
  path: string,
  init: RequestInit,
  withCsrf = false,
): Promise<ApiResult<T>> {
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json");
  if (init.body) headers.set("content-type", "application/json");
  if (withCsrf) {
    const csrf = readCookie("__Host-nm_csrf");
    if (csrf) headers.set("x-csrf-token", csrf);
  }

  try {
    const response = await fetch(`/api/v1${path}`, {
      ...init,
      headers,
      credentials: "include",
    });

    if (response.status === 204) {
      return { ok: true, data: undefined as T };
    }

    const body = (await response.json().catch(() => ({}))) as ProblemBody;
    if (!response.ok) {
      return {
        ok: false,
        error: {
          status: response.status,
          code: body.code,
          message: body.detail ?? body.title ?? "İstek başarısız oldu.",
          errors: body.errors,
        },
      };
    }
    return { ok: true, data: body as T };
  } catch {
    return {
      ok: false,
      error: { status: 0, message: "Sunucuya ulaşılamadı." },
    };
  }
}

export function apiGet<T>(path: string): Promise<ApiResult<T>> {
  return request<T>(path, { method: "GET" });
}

export function apiPost<T>(path: string, body: unknown, withCsrf = false): Promise<ApiResult<T>> {
  return request<T>(path, { method: "POST", body: JSON.stringify(body) }, withCsrf);
}

export function apiDelete<T>(path: string, withCsrf = true): Promise<ApiResult<T>> {
  return request<T>(path, { method: "DELETE" }, withCsrf);
}
