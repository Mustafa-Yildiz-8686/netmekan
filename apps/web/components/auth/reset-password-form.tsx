"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import { ResetPasswordRequestSchema, type AuthSuccess } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiPost } from "@/lib/auth-client";

export function ResetPasswordForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError(t("passwordMismatch"));
      return;
    }

    const parsed = ResetPasswordRequestSchema.safeParse({ token, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("genericError"));
      return;
    }

    setPending(true);
    const result = await apiPost<AuthSuccess>("/auth/password/reset", parsed.data);
    if (!result.ok) {
      setPending(false);
      setError(result.error.message || t("genericError"));
      return;
    }

    window.location.assign(`/${locale}`);
  }

  if (!token) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-black tracking-tight">{t("resetTitle")}</h1>
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {t("resetMissing")}
        </p>
        <Link href="/forgot-password" className="text-[var(--link)] hover:underline">
          {t("forgotButton")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <h1 className="text-2xl font-black tracking-tight">{t("resetTitle")}</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("resetDescription")}</p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}

      <Input
        label={t("newPassword")}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <Input
        label={t("confirmPassword")}
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
      />

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("resetPending") : t("resetButton")}
      </Button>
    </form>
  );
}
