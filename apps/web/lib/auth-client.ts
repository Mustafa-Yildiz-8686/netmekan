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
  _withCsrf = false,
): Promise<ApiResult<T>> {
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json");
  if (init.body) headers.set("content-type", "application/json");
  // If a session exists, the API requires CSRF even on public endpoints such
  // as login (login-CSRF defence). Sending the token whenever the cookie is
  // present keeps every form working, logged in or not.
  const csrf = readCookie("__Host-nm_csrf");
  if (csrf) headers.set("x-csrf-token", csrf);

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

export function apiPatch<T>(path: string, body: unknown, withCsrf = true): Promise<ApiResult<T>> {
  return request<T>(path, { method: "PATCH", body: JSON.stringify(body) }, withCsrf);
}

export function apiPut<T>(path: string, body: unknown, withCsrf = true): Promise<ApiResult<T>> {
  return request<T>(path, { method: "PUT", body: JSON.stringify(body) }, withCsrf);
}

export function apiDelete<T>(path: string, body?: unknown, withCsrf = true): Promise<ApiResult<T>> {
  return request<T>(
    path,
    body === undefined ? { method: "DELETE" } : { method: "DELETE", body: JSON.stringify(body) },
    withCsrf,
  );
}
