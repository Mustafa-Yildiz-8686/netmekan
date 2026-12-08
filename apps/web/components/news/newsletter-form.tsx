"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import { apiPost } from "@/lib/auth-client";
import { turnstileTokenForDevelopment } from "@/lib/captcha";

export function NewsletterForm() {
  const t = useTranslations("Newsletter");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "pending" | "sent" | "error">("idle");
  const [startedAt] = useState(() => Date.now());

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    setState("pending");
    const result = await apiPost(
      "/newsletter/subscribe",
      {
        email,
        locale,
        turnstileToken: turnstileTokenForDevelopment(),
        startedAt,
      },
      false,
    );
    setState(result.ok ? "sent" : "error");
  }

  if (state === "sent") {
    return <p className="text-sm text-[var(--text-muted)]">{t("checkEmail")}</p>;
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <Input
          label={t("emailLabel")}
          name="newsletter-email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <Button type="submit" disabled={state === "pending"}>
        {state === "pending" ? t("sending") : t("subscribe")}
      </Button>
      {state === "error" ? <p className="text-xs text-[var(--danger)]">{t("error")}</p> : null}
    </form>
  );
}
