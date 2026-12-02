"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { MfaEnableResponse, MfaSetupResponse, MfaStatusResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiDelete, apiGet, apiPost } from "@/lib/auth-client";

export function MfaPanel() {
  const t = useTranslations("Auth");
  const [status, setStatus] = useState<MfaStatusResponse | null>(null);
  const [setup, setSetup] = useState<MfaSetupResponse | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [unauthenticated, setUnauthenticated] = useState(false);

  const load = useCallback(async () => {
    const result = await apiGet<MfaStatusResponse>("/me/mfa");
    if (result.ok) {
      setStatus(result.data);
      setUnauthenticated(false);
    } else if (result.error.status === 401) {
      setUnauthenticated(true);
    } else {
      setError(result.error.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function startSetup() {
    setError(null);
    setPending(true);
    const result = await apiPost<MfaSetupResponse>("/me/mfa/totp/setup", {}, true);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setSetup(result.data);
    setRecoveryCodes(null);
  }

  async function enable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const result = await apiPost<MfaEnableResponse>("/me/mfa/totp/enable", { code }, true);
    setPending(false);
    if (!result.ok) {
      setError(t("mfaInvalid"));
      return;
    }
    setRecoveryCodes(result.data.recoveryCodes);
    setSetup(null);
    setCode("");
    await load();
  }

  async function disable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const result = await apiDelete<null>("/me/mfa/totp", { password });
    setPending(false);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setPassword("");
    setRecoveryCodes(null);
    await load();
  }

  if (loading) {
    return <p className="text-sm text-[var(--text-muted)]">{t("mfaDescription")}</p>;
  }

  if (unauthenticated) {
    return (
      <p className="text-sm">
        <Link href="/login" className="text-[var(--link)] hover:underline">
          {t("loginButton")}
        </Link>
      </p>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight">{t("mfaTitle")}</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{t("mfaDescription")}</p>
        </div>
        <span
          className={
            status?.enabled
              ? "rounded-full bg-[var(--success)]/10 px-2.5 py-1 text-xs font-semibold text-[var(--success)]"
              : "rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]"
          }
        >
          {status?.enabled ? t("mfaEnabled") : t("mfaDisabled")}
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}

      {recoveryCodes ? (
        <div className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <h3 className="text-sm font-semibold">{t("mfaRecoveryTitle")}</h3>
          <p className="text-sm text-[var(--text-muted)]">{t("mfaRecoveryBody")}</p>
          <ul className="grid grid-cols-2 gap-2 font-mono text-sm">
            {recoveryCodes.map((value) => (
              <li key={value} className="rounded bg-[var(--surface)] px-2 py-1">
                {value}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {setup ? (
        <form onSubmit={enable} className="space-y-4" noValidate>
          <p className="text-sm text-[var(--text-muted)]">{t("mfaScanHint")}</p>
          <Image
            src={setup.qrDataUrl}
            alt={t("mfaScanHint")}
            width={192}
            height={192}
            unoptimized
            className="rounded-[var(--radius-md)] border border-[var(--border)] bg-white p-2"
          />
          <p className="text-xs text-[var(--text-muted)]">
            {t("mfaSecret")}: <span className="font-mono text-[var(--text)]">{setup.secret}</span>
          </p>
          <Input
            label={t("mfaCode")}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {t("mfaEnableButton")}
            </Button>
            <Button variant="secondary" onClick={() => setSetup(null)}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      ) : status?.enabled ? (
        <form onSubmit={disable} className="space-y-4" noValidate>
          <p className="text-sm text-[var(--text-muted)]">
            {t("mfaRecoveryRemaining", { count: status.recoveryCodesRemaining })}
          </p>
          <p className="text-sm text-[var(--text-muted)]">{t("mfaDisableHint")}</p>
          <Input
            label={t("currentPassword")}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Button type="submit" variant="danger" disabled={pending}>
            {t("mfaDisable")}
          </Button>
        </form>
      ) : (
        <Button onClick={startSetup} disabled={pending}>
          {pending ? t("mfaSetupPending") : t("mfaEnable")}
        </Button>
      )}
    </section>
  );
}
