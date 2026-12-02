"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, Input, Textarea } from "@netmekan/ui";
import { ContactRequestSchema, type SimpleStatus } from "@netmekan/contracts";
import { apiPost } from "@/lib/auth-client";
import { turnstileTokenForDevelopment } from "@/lib/captcha";

export function ContactForm() {
  const t = useTranslations("Pages");
  const tAuth = useTranslations("Auth");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    const parsed = ContactRequestSchema.safeParse({
      name,
      email,
      subject,
      message,
      turnstileToken: turnstileTokenForDevelopment(),
      startedAt: Date.now() - 5_000,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? tAuth("genericError"));
      return;
    }

    setPending(true);
    const result = await apiPost<SimpleStatus>("/contact", parsed.data);
    setPending(false);
    if (!result.ok) {
      setError(
        result.error.code === "auth.captcha_failed"
          ? tAuth("captchaError")
          : result.error.message || tAuth("genericError"),
      );
      return;
    }

    setName("");
    setEmail("");
    setSubject("");
    setMessage("");
    setSuccess(true);
  }

  return (
    <form
      onSubmit={onSubmit}
      className="mt-6 space-y-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5"
      noValidate
    >
      <h2 className="text-lg font-bold tracking-tight">{t("contactTitle")}</h2>
      <p className="text-sm text-[var(--text-muted)]">{t("contactPrivacy")}</p>

      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}
      {success ? (
        <p
          role="status"
          className="rounded-[var(--radius-md)] bg-[var(--success)]/10 p-3 text-sm text-[var(--success)]"
        >
          {t("contactSuccess")}
        </p>
      ) : null}

      <Input
        label={t("contactNameLabel")}
        name="name"
        autoComplete="name"
        required
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <Input
        label={t("contactEmailLabel")}
        name="email"
        type="email"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Input
        label={t("contactSubjectLabel")}
        name="subject"
        required
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
      />
      <Textarea
        label={t("contactMessageLabel")}
        name="message"
        rows={6}
        required
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
      <Button type="submit" disabled={pending}>
        {pending ? t("contactSending") : t("contactSend")}
      </Button>
      <p className="text-xs text-[var(--text-muted)]">{tAuth("devCaptchaNote")}</p>
    </form>
  );
}
