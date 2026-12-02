"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import {
  AccountDeleteRequestSchema,
  AccountPasswordRequestSchema,
  EmailChangeRequestSchema,
  UsernameChangeRequestSchema,
  type SimpleStatus,
} from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiPost } from "@/lib/auth-client";

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
    >
      {message}
    </p>
  );
}

function SuccessBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="status"
      className="rounded-[var(--radius-md)] bg-[var(--success)]/10 p-3 text-sm text-[var(--success)]"
    >
      {message}
    </p>
  );
}

export function EmailChangeForm() {
  const t = useTranslations("Auth");
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = EmailChangeRequestSchema.safeParse({ newEmail, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("genericError"));
      return;
    }
    setPending(true);
    const result = await apiPost<SimpleStatus>("/me/email/change", parsed.data, true);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message || t("genericError"));
      return;
    }
    setNewEmail("");
    setPassword("");
    setSuccess(t("emailChangeSent"));
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold tracking-tight">{t("emailChangeTitle")}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("emailChangeDescription")}</p>
      </div>
      <ErrorBox message={error} />
      <SuccessBox message={success} />
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label={t("newEmail")}
          name="newEmail"
          type="email"
          autoComplete="email"
          required
          value={newEmail}
          onChange={(event) => setNewEmail(event.target.value)}
        />
        <Input
          label={t("currentPassword")}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={pending}>
          {t("emailChangeButton")}
        </Button>
      </form>
    </section>
  );
}

export function UsernameChangeForm() {
  const t = useTranslations("Auth");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = UsernameChangeRequestSchema.safeParse({ username, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("genericError"));
      return;
    }
    setPending(true);
    const result = await apiPost<SimpleStatus>("/me/username/change", parsed.data, true);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message || t("genericError"));
      return;
    }
    setUsername("");
    setPassword("");
    setSuccess(t("usernameChanged"));
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold tracking-tight">{t("usernameChangeTitle")}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("usernameChangeDescription")}</p>
      </div>
      <ErrorBox message={error} />
      <SuccessBox message={success} />
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label={t("usernameLabel")}
          name="username"
          autoComplete="username"
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <Input
          label={t("currentPassword")}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={pending}>
          {t("usernameChangeButton")}
        </Button>
      </form>
    </section>
  );
}

export function DataExportForm() {
  const t = useTranslations("Auth");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = AccountPasswordRequestSchema.safeParse({ password });
    if (!parsed.success) {
      setError(t("genericError"));
      return;
    }
    setPending(true);
    const result = await apiPost<SimpleStatus>("/me/export", parsed.data, true);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message || t("genericError"));
      return;
    }
    setPassword("");
    setSuccess(t("exportSent"));
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold tracking-tight">{t("dataTitle")}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("dataDescription")}</p>
      </div>
      <ErrorBox message={error} />
      <SuccessBox message={success} />
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label={t("currentPassword")}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={pending}>
          {t("exportButton")}
        </Button>
      </form>
    </section>
  );
}

export function DeleteAccountForm() {
  const t = useTranslations("Auth");
  const tCommon = useTranslations("Common");
  const locale = useLocale();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [scheduled, setScheduled] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = AccountDeleteRequestSchema.safeParse({ password, confirmation });
    if (!parsed.success) {
      setError(t("deleteConfirmLabel"));
      return;
    }
    setPending(true);
    const result = await apiPost<SimpleStatus>("/me/delete", parsed.data, true);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message || t("genericError"));
      return;
    }
    setScheduled(true);
  }

  if (scheduled) {
    return (
      <section className="space-y-3">
        <h2 className="text-lg font-bold tracking-tight">{t("dangerTitle")}</h2>
        <p
          role="status"
          className="rounded-[var(--radius-md)] bg-[var(--success)]/10 p-3 text-sm text-[var(--success)]"
        >
          {t("deletePending")}
        </p>
        <Link href="/" className="text-sm text-[var(--link)] hover:underline">
          {tCommon("backHome")}
        </Link>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold tracking-tight">{t("dangerTitle")}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("dangerDescription")}</p>
      </div>
      <p className="rounded-[var(--radius-md)] border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]">
        {t("deleteWarning")}
      </p>
      <ErrorBox message={error} />
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label={t("currentPassword")}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Input
          label={t("deleteConfirmLabel")}
          name="confirmation"
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
        />
        <Button type="submit" variant="danger" disabled={pending}>
          {t("deleteButton")}
        </Button>
      </form>
      <Link href={`/${locale}`} className="text-sm text-[var(--link)] hover:underline">
        {tCommon("backHome")}
      </Link>
    </section>
  );
}
