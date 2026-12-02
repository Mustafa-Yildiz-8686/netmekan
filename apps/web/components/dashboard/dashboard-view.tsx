"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { DashboardResponse } from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/auth-client";

export function DashboardView() {
  const t = useTranslations("Dashboard");
  const tAuth = useTranslations("Auth");
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [unauthenticated, setUnauthenticated] = useState(false);

  useEffect(() => {
    let active = true;
    apiGet<DashboardResponse>("/me/dashboard").then((result) => {
      if (!active) return;
      if (result.ok) setData(result.data);
      else if (result.error.status === 401) setUnauthenticated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  if (unauthenticated) {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <h1 className="text-2xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-3 text-sm">
          <Link href="/login" className="text-[var(--link)] hover:underline">
            {tAuth("loginButton")}
          </Link>
        </p>
      </div>
    );
  }

  if (!data) {
    return <p className="py-10 text-sm text-[var(--text-muted)]">{t("description")}</p>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
      </div>

      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold">{t("completeness")}</h2>
          <span className="text-sm font-bold">{data.profileCompleteness}%</span>
        </div>
        <progress
          className="mt-2 h-2 w-full overflow-hidden rounded-full accent-[var(--primary)]"
          max={100}
          value={data.profileCompleteness}
        >
          {data.profileCompleteness}%
        </progress>
        <Link
          href="/me/settings"
          className="mt-3 inline-block text-sm text-[var(--link)] hover:underline"
        >
          {t("settings")}
        </Link>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [t("followers"), data.counts.followers],
          [t("following"), data.counts.following],
          [t("media"), data.counts.media],
          [t("notifications"), data.counts.unreadNotifications],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <p className="text-2xl font-black">{value}</p>
            <p className="text-xs text-[var(--text-muted)]">{label}</p>
          </div>
        ))}
      </div>

      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="text-sm font-semibold">{t("security")}</h2>
        <ul className="mt-2 space-y-1 text-sm text-[var(--text-muted)]">
          <li>{data.security.mfaEnabled ? t("mfaOn") : t("mfaOff")}</li>
          <li>
            {t("sessions")}: {data.security.activeSessions}
          </li>
          <li>{data.security.emailVerified ? t("emailVerified") : "—"}</li>
        </ul>
        <Link
          href="/me/security"
          className="mt-3 inline-block text-sm text-[var(--link)] hover:underline"
        >
          {t("manageSecurity")}
        </Link>
      </section>

      <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="text-sm font-semibold">{t("recentMedia")}</h2>
        {data.recentMedia.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--text-muted)]">{t("noMedia")}</p>
        ) : (
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {data.recentMedia.map((media) => (
              <li key={media.id}>
                <Image
                  src={media.url}
                  alt=""
                  width={160}
                  height={160}
                  unoptimized
                  className="aspect-square w-full rounded-[var(--radius-md)] object-cover"
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
