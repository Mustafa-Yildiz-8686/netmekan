"use client";

import { useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import { RegisterRequestSchema } from "@netmekan/contracts";
import { Link, useRouter } from "@/i18n/navigation";
import { apiPost } from "@/lib/auth-client";
import { turnstileTokenForDevelopment } from "@/lib/captcha";

export function RegisterForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const router = useRouter();
  const startedAt = useRef(Date.now());
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acknowledgePrivacy, setAcknowledgePrivacy] = useState(false);
  const [newsletter, setNewsletter] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = RegisterRequestSchema.safeParse({
      email,
      username,
      password,
      birthDate,
      acceptTerms,
      acknowledgePrivacy,
      newsletter,
      locale,
      turnstileToken: turnstileTokenForDevelopment(),
      startedAt: startedAt.current,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("genericError"));
      return;
    }

    setPending(true);
    const result = await apiPost("/auth/register", parsed.data);
    if (!result.ok) {
      setPending(false);
      setError(
        result.error.code === "auth.captcha_failed"
          ? t("captchaError")
          : result.error.message || t("genericError"),
      );
      return;
    }

    router.push("/check-email");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <h1 className="text-2xl font-black tracking-tight">{t("registerTitle")}</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("registerDescription")}</p>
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
        label={t("email")}
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Input
        label={t("username")}
        name="username"
        autoComplete="username"
        required
        minLength={3}
        maxLength={24}
        hint={t("usernameHint")}
        value={username}
        onChange={(event) => setUsername(event.target.value)}
      />
      <Input
        label={t("password")}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        hint={t("passwordHint")}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <Input
        label={t("birthDate")}
        name="birthDate"
        type="date"
        autoComplete="bday"
        required
        hint={t("birthDateHint")}
        value={birthDate}
        onChange={(event) => setBirthDate(event.target.value)}
      />

      <div className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border)] p-3">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            required
            checked={acceptTerms}
            onChange={(event) => setAcceptTerms(event.target.checked)}
            className="mt-0.5 size-4 rounded border-[var(--border)]"
          />
          <span>
            {t("acceptTerms")}{" "}
            <Link href="/terms" className="text-[var(--link)] underline">
              {t("termsLink")}
            </Link>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            required
            checked={acknowledgePrivacy}
            onChange={(event) => setAcknowledgePrivacy(event.target.checked)}
            className="mt-0.5 size-4 rounded border-[var(--border)]"
          />
          <span>
            {t("acknowledgePrivacy")}{" "}
            <Link href="/privacy" className="text-[var(--link)] underline">
              {t("privacyLink")}
            </Link>
          </span>
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={newsletter}
            onChange={(event) => setNewsletter(event.target.checked)}
            className="mt-0.5 size-4 rounded border-[var(--border)]"
          />
          {t("newsletter")}
        </label>
      </div>

      {process.env.NODE_ENV !== "production" ? (
        <p className="text-xs text-[var(--text-muted)]">{t("devCaptchaNote")}</p>
      ) : null}

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("registerPending") : t("registerButton")}
      </Button>

      <p className="text-center text-sm text-[var(--text-muted)]">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-semibold text-[var(--link)] hover:underline">
          {t("loginLink")}
        </Link>
      </p>
    </form>
  );
}
