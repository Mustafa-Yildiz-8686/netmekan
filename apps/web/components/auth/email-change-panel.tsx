"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import { Link } from "@/i18n/navigation";
import { apiPost } from "@/lib/auth-client";

type State = "idle" | "pending" | "success" | "error";

export function EmailChangePanel() {
  const t = useTranslations("Auth");
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [state, setState] = useState<State>(token ? "idle" : "error");

  async function confirm() {
    setState("pending");
    const result = await apiPost("/auth/email/change/confirm", { token });
    setState(result.ok ? "success" : "error");
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("emailChangeConfirmTitle")}</h1>
      {state === "idle" ? (
        <>
          <p className="text-sm text-[var(--text-muted)]">{t("emailChangeConfirmBody")}</p>
          <Button onClick={confirm}>{t("emailChangeConfirmAction")}</Button>
        </>
      ) : null}
      {state === "pending" ? (
        <p role="status" className="text-sm text-[var(--text-muted)]">
          {t("mfaVerifyPending")}
        </p>
      ) : null}
      {state === "success" ? (
        <>
          <p
            role="status"
            className="rounded-[var(--radius-md)] bg-[var(--success)]/10 p-3 text-sm text-[var(--success)]"
          >
            {t("emailChangeConfirmSuccess")}
          </p>
          <Link href="/login" className="text-[var(--link)] hover:underline">
            {t("loginButton")}
          </Link>
        </>
      ) : null}
      {state === "error" ? (
        <>
          <p
            role="alert"
            className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
          >
            {t("emailChangeConfirmError")}
          </p>
          <Link href="/login" className="text-[var(--link)] hover:underline">
            {t("backToLogin")}
          </Link>
        </>
      ) : null}
    </div>
  );
}
