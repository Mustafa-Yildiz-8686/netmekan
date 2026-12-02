"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { apiPost } from "@/lib/auth-client";

type State = "pending" | "success" | "error" | "missing";

export function VerifyEmailPanel() {
  const t = useTranslations("Auth");
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [state, setState] = useState<State>(token ? "pending" : "missing");
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    apiPost("/auth/email/verify", { token }).then((result) => {
      setState(result.ok ? "success" : "error");
    });
  }, [token]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("verifyTitle")}</h1>
      {state === "pending" ? (
        <p role="status" className="text-sm text-[var(--text-muted)]">
          {t("verifyPending")}
        </p>
      ) : null}
      {state === "success" ? (
        <>
          <p
            role="status"
            className="rounded-[var(--radius-md)] bg-[var(--success)]/10 p-3 text-sm text-[var(--success)]"
          >
            {t("verifySuccess")}
          </p>
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)]"
          >
            {t("loginButton")}
          </Link>
        </>
      ) : null}
      {state === "error" || state === "missing" ? (
        <>
          <p
            role="alert"
            className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
          >
            {t("verifyError")}
          </p>
          <Link href="/login" className="text-[var(--link)] hover:underline">
            {t("backToLogin")}
          </Link>
        </>
      ) : null}
    </div>
  );
}
