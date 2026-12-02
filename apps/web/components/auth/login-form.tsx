"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import {
  LoginRequestSchema,
  type AuthSuccess,
  type MfaRequiredResponse,
} from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiPost } from "@/lib/auth-client";
import { turnstileTokenForDevelopment } from "@/lib/captcha";

export function LoginForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = LoginRequestSchema.safeParse({
      identifier,
      password,
      rememberMe,
      turnstileToken: turnstileTokenForDevelopment() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("genericError"));
      return;
    }

    setPending(true);
    const result = await apiPost<AuthSuccess | MfaRequiredResponse>("/auth/login", parsed.data);
    if (!result.ok) {
      setPending(false);
      setError(
        result.error.code === "auth.rate_limited"
          ? t("rateLimited")
          : result.error.message || t("genericError"),
      );
      return;
    }

    if ("mfaRequired" in result.data) {
      setMfaRequired(true);
      setPending(false);
      return;
    }

    window.location.assign(
      result.data.user.mustChangePassword ? `/${locale}/me/security` : `/${locale}`,
    );
  }

  async function verifyMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const result = await apiPost<AuthSuccess>("/auth/mfa/verify", { code: mfaCode }, true);
    if (!result.ok) {
      setPending(false);
      setError(result.error.message || t("mfaInvalid"));
      return;
    }
    window.location.assign(
      result.data.user.mustChangePassword ? `/${locale}/me/security` : `/${locale}`,
    );
  }

  if (mfaRequired) {
    return (
      <form onSubmit={verifyMfa} className="space-y-4" noValidate>
        <div>
          <h1 className="text-2xl font-black tracking-tight">{t("mfaPendingTitle")}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{t("mfaPendingBody")}</p>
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
          label={t("mfaCode")}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          value={mfaCode}
          onChange={(event) => setMfaCode(event.target.value)}
          hint={t("mfaRecoveryHint")}
        />
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? t("mfaVerifyPending") : t("mfaVerifyButton")}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <h1 className="text-2xl font-black tracking-tight">{t("loginTitle")}</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("loginDescription")}</p>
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
        label={t("identifier")}
        name="identifier"
        autoComplete="username"
        required
        value={identifier}
        onChange={(event) => setIdentifier(event.target.value)}
      />
      <Input
        label={t("password")}
        name="password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={rememberMe}
          onChange={(event) => setRememberMe(event.target.checked)}
          className="size-4 rounded border-[var(--border)]"
        />
        {t("rememberMe")}
      </label>

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("loginPending") : t("loginButton")}
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link href="/forgot-password" className="text-[var(--link)] hover:underline">
          {t("forgotTitle")}
        </Link>
        <span className="text-[var(--text-muted)]">
          {t("noAccount")}{" "}
          <Link href="/register" className="font-semibold text-[var(--link)] hover:underline">
            {t("registerLink")}
          </Link>
        </span>
      </div>
    </form>
  );
}
