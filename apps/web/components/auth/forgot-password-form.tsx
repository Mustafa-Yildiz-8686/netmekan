"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import { ForgotPasswordRequestSchema } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiPost } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const t = useTranslations("Auth");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = ForgotPasswordRequestSchema.safeParse({ email, locale: "tr" });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("genericError"));
      return;
    }

    setPending(true);
    const result = await apiPost("/auth/password/forgot", {
      ...parsed.data,
      locale: document.documentElement.lang === "en" ? "en" : "tr",
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error.message || t("genericError"));
      return;
    }
    setSent(true);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div>
        <h1 className="text-2xl font-black tracking-tight">{t("forgotTitle")}</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("forgotDescription")}</p>
      </div>

      {sent ? (
        <p
          role="status"
          className="rounded-[var(--radius-md)] bg-[var(--success)]/10 p-3 text-sm text-[var(--success)]"
        >
          {t("forgotSent")}
        </p>
      ) : null}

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

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t("forgotPending") : t("forgotButton")}
      </Button>

      <p className="text-center text-sm">
        <Link href="/login" className="text-[var(--link)] hover:underline">
          {t("backToLogin")}
        </Link>
      </p>
    </form>
  );
}
