"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { MeSession, MeSessionsResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiDelete, apiGet, type ApiFailure } from "@/lib/auth-client";

export function SessionsPanel() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [sessions, setSessions] = useState<MeSession[]>([]);
  const [error, setError] = useState<ApiFailure | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const result = await apiGet<MeSessionsResponse>("/me/sessions");
    if (result.ok) {
      setSessions(result.data.sessions);
      setError(null);
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function revoke(session: MeSession) {
    const result = await apiDelete<null>(`/me/sessions/${session.id}`);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (session.current) {
      window.location.assign(`/${locale}/login`);
      return;
    }
    await load();
  }

  async function revokeOthers() {
    const result = await apiDelete<null>("/me/sessions");
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await load();
  }

  const formatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  if (loading) {
    return <p className="text-sm text-[var(--text-muted)]">{t("sessionsDescription")}</p>;
  }

  if (error?.status === 401) {
    return (
      <p className="text-sm">
        <Link href="/login" className="text-[var(--link)] hover:underline">
          {t("loginButton")}
        </Link>
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {error.message}
        </p>
      ) : null}

      {sessions.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">{t("noSessions")}</p>
      ) : (
        <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)]">
          {sessions.map((session) => (
            <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  {session.userAgentSummary ?? "—"}
                  {session.current ? (
                    <span className="rounded-full bg-[var(--primary)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--primary)]">
                      {t("current")}
                    </span>
                  ) : null}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  {t("lastUsed")}: {formatter.format(new Date(session.lastUsedAt))} · {t("expires")}
                  : {formatter.format(new Date(session.expiresAt))}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => revoke(session)}>
                {t("revoke")}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {sessions.length > 1 ? (
        <Button variant="danger" size="sm" onClick={revokeOthers}>
          {t("revokeOthers")}
        </Button>
      ) : null}
    </div>
  );
}
