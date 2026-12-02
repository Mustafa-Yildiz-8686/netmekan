"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import { PasswordChangeRequestSchema, type SimpleStatus } from "@netmekan/contracts";
import { apiPost } from "@/lib/auth-client";

export function PasswordChangeForm() {
  const t = useTranslations("Auth");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword !== confirmNewPassword) {
      setError(t("passwordMismatch"));
      return;
    }

    const parsed = PasswordChangeRequestSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("genericError"));
      return;
    }

    setPending(true);
    const result = await apiPost<SimpleStatus>("/me/password/change", parsed.data, true);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message || t("genericError"));
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setSuccess(true);
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold tracking-tight">{t("passwordChangeTitle")}</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">{t("passwordChangeDescription")}</p>
      </div>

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
          {t("passwordChanged")}
        </p>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Input
          label={t("currentPassword")}
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
        />
        <Input
          label={t("newPassword")}
          name="newPassword"
          type="password"
          autoComplete="new-password"
          required
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          hint={t("passwordHint")}
        />
        <Input
          label={t("confirmNewPassword")}
          name="confirmNewPassword"
          type="password"
          autoComplete="new-password"
          required
          value={confirmNewPassword}
          onChange={(event) => setConfirmNewPassword(event.target.value)}
        />
        <Button type="submit" disabled={pending}>
          {t("passwordChangeButton")}
        </Button>
      </form>
    </section>
  );
}
