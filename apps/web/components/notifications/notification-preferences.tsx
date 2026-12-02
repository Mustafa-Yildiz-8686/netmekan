"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { NotificationPreferencesResponse, NotificationType } from "@netmekan/contracts";
import { apiGet, apiPut } from "@/lib/auth-client";

const TYPES: NotificationType[] = [
  "reply",
  "quote",
  "mention",
  "reaction",
  "follow",
  "watched_thread",
  "watched_board",
  "mod",
  "system",
];

export function NotificationPreferences() {
  const t = useTranslations("Notifications");
  const [preferences, setPreferences] = useState<
    NotificationPreferencesResponse["preferences"] | null
  >(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    apiGet<NotificationPreferencesResponse>("/me/notification-preferences").then((result) => {
      if (result.ok) setPreferences(result.data.preferences);
    });
  }, []);

  async function save() {
    if (!preferences) return;
    setPending(true);
    const result = await apiPut<NotificationPreferencesResponse>(
      "/me/notification-preferences",
      { preferences },
      true,
    );
    setPending(false);
    if (result.ok) {
      setPreferences(result.data.preferences);
      setSaved(true);
    }
  }

  if (!preferences) {
    return <p className="py-8 text-sm text-[var(--text-muted)]">{t("preferencesDescription")}</p>;
  }

  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="text-2xl font-black tracking-tight">{t("preferencesTitle")}</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">{t("preferencesDescription")}</p>

      <div className="mt-5 overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-left">
              <th className="p-3 font-semibold">{t("title")}</th>
              <th className="p-3 font-semibold">{t("inApp")}</th>
              <th className="p-3 font-semibold">{t("email")}</th>
              <th className="p-3 font-semibold">{t("push")}</th>
            </tr>
          </thead>
          <tbody>
            {TYPES.map((type) => (
              <tr key={type} className="border-b border-[var(--border)] last:border-0">
                <th scope="row" className="p-3 text-left font-medium">
                  {t(`types.${type}`)}
                </th>
                {(["inApp", "email", "push"] as const).map((channel) => (
                  <td key={channel} className="p-3">
                    <input
                      type="checkbox"
                      className="size-4 accent-[var(--primary)]"
                      checked={preferences[type][channel]}
                      disabled={channel === "push"}
                      onChange={(event) =>
                        setPreferences((current) =>
                          current
                            ? {
                                ...current,
                                [type]: { ...current[type], [channel]: event.target.checked },
                              }
                            : current,
                        )
                      }
                      aria-label={`${t(`types.${type}`)} — ${t(channel)}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {saved ? (
        <p
          role="status"
          className="mt-3 rounded-[var(--radius-md)] bg-[var(--success)]/10 p-3 text-sm text-[var(--success)]"
        >
          {t("saved")}
        </p>
      ) : null}
      <Button className="mt-4" onClick={save} disabled={pending}>
        {t("save")}
      </Button>
    </div>
  );
}
