"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Textarea } from "@netmekan/ui";
import type { ReportReason } from "@netmekan/contracts";
import { apiPost } from "@/lib/auth-client";

export function ReportButton({
  targetType,
  targetId,
}: {
  targetType: "post" | "thread" | "user" | "profile";
  targetId: string;
}) {
  const t = useTranslations("Report");
  const tAuth = useTranslations("Auth");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("spam");
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    const result = await apiPost("/reports", { targetType, targetId, reason, details }, true);
    setPending(false);
    if (!result.ok) {
      setError(result.error.status === 401 ? tAuth("loginButton") : result.error.message);
      return;
    }
    setSent(true);
    setOpen(false);
  }

  if (sent) {
    return <span className="text-xs text-[var(--success)]">{t("sent")}</span>;
  }

  return (
    <div className="inline-block">
      <Button size="sm" variant="ghost" onClick={() => setOpen((value) => !value)}>
        {t("button")}
      </Button>
      {open ? (
        <div className="mt-2 w-72 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-3 text-sm shadow-[var(--shadow-1)]">
          <p className="font-semibold">{t("title")}</p>
          <label className="mt-2 block text-xs font-medium">
            {t("reason")}
            <select
              value={reason}
              onChange={(event) => setReason(event.target.value as ReportReason)}
              className="mt-1 h-9 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-2 text-sm"
            >
              {(["spam", "harassment", "hate", "illegal", "personal_data", "other"] as const).map(
                (value) => (
                  <option key={value} value={value}>
                    {t(value)}
                  </option>
                ),
              )}
            </select>
          </label>
          <div className="mt-2">
            <Textarea
              label={t("details")}
              rows={2}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
            />
          </div>
          {error ? (
            <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          <div className="mt-2 flex gap-2">
            <Button size="sm" onClick={submit} disabled={pending}>
              {t("send")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
