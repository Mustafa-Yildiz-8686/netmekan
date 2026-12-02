import type { Metadata } from "next";
import { headers } from "next/headers";
import {
  ForumLatestResponseSchema,
  HealthResponseSchema,
  ReadyResponseSchema,
} from "@netmekan/contracts";
import { getTranslations } from "next-intl/server";
import { Card, CardContent, CardHeader, CardTitle, EmptyState } from "@netmekan/ui";
import { Link } from "@/i18n/navigation";
import { fetchApi } from "@/lib/api";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return {
    title: t("siteTitle"),
    description: t("siteDescription"),
    alternates: {
      canonical: `/${locale}`,
      languages: { tr: "/tr", en: "/en", "x-default": "/tr" },
    },
  };
}

function StatusPill({ state, label }: { state: "up" | "down" | "unknown"; label: string }) {
  const classes =
    state === "up"
      ? "bg-[var(--success)]/10 text-[var(--success)] ring-[var(--success)]/30"
      : state === "down"
        ? "bg-[var(--danger)]/10 text-[var(--danger)] ring-[var(--danger)]/30"
        : "bg-[var(--warning)]/10 text-[var(--warning)] ring-[var(--warning)]/30";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${classes}`}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  const [t, forumT, health, readiness, latest] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Forum"),
    fetchApi("/healthz", HealthResponseSchema),
    fetchApi("/readyz", ReadyResponseSchema),
    fetchApi(`/forum/latest?locale=${locale}&limit=8`, ForumLatestResponseSchema),
  ]);

  const apiState = health.ok ? "up" : health.reachable ? "down" : "unknown";
  const readyState =
    readiness.data?.status === "ready" ? "up" : readiness.reachable ? "down" : "unknown";
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "netmekan",
    url: `/${locale}`,
    inLanguage: locale,
    potentialAction: {
      "@type": "SearchAction",
      target: `/${locale}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  function formatUptime(seconds: number | undefined): string {
    if (seconds === undefined) return "—";
    if (seconds < 60) return `${Math.round(seconds)} ${t("seconds")}`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} ${t("minutes")}`;
    const hours = Math.floor(minutes / 60);
    return `${hours} ${t("hours")} ${minutes % 60} ${t("minutes")}`;
  }

  return (
    <div className="space-y-10">
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replaceAll("<", "\\u003c"),
        }}
      />
      <section aria-labelledby="welcome-heading" className="max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">
          {t("eyebrow")}
        </p>
        <h1
          id="welcome-heading"
          className="mt-3 text-4xl font-black tracking-tight text-balance sm:text-5xl"
        >
          {t("title")}
        </h1>
        <p className="mt-4 text-lg text-[var(--text-muted)]">{t("subtitle")}</p>
      </section>

      <section aria-labelledby="latest-heading">
        <div className="flex items-center justify-between gap-3">
          <h2 id="latest-heading" className="text-lg font-bold">
            {forumT("sortLatest")}
          </h2>
          <Link href="/forum" className="text-sm text-[var(--link)] hover:underline">
            {forumT("indexTitle")}
          </Link>
        </div>
        <ul className="mt-4 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
          {latest.data?.items.length ? (
            latest.data.items.map((thread) => (
              <li key={thread.id}>
                <Link
                  href={`/forum/t/${thread.publicId}`}
                  className="block px-4 py-3 hover:bg-[var(--surface-2)]"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{thread.title}</span>
                    <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                      {thread.board.name}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-[var(--text-muted)]">
                    {thread.author.displayName} · {thread.replyCount} {forumT("replies")}
                  </span>
                </Link>
              </li>
            ))
          ) : (
            <li className="px-4 py-6 text-sm text-[var(--text-muted)]">{forumT("noThreads")}</li>
          )}
        </ul>
      </section>

      <section aria-labelledby="health-heading">
        <h2 id="health-heading" className="text-lg font-bold">
          {t("statusHeading")}
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-3">
              <CardTitle>{t("api")}</CardTitle>
              <StatusPill
                state={apiState}
                label={
                  apiState === "up" ? t("up") : apiState === "down" ? t("down") : t("unreachable")
                }
              />
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">{t("version")}</dt>
                  <dd className="font-mono">{health.data?.version ?? "—"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">{t("uptime")}</dt>
                  <dd className="font-mono">{formatUptime(health.data?.uptimeSeconds)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">{t("address")}</dt>
                  <dd className="font-mono text-xs">/api/v1</dd>
                </div>
              </dl>
              {health.error ? (
                <p className="mt-3 text-xs text-[var(--danger)]">{health.error}</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-3">
              <CardTitle>{t("dependencies")}</CardTitle>
              <StatusPill
                state={readyState}
                label={readiness.data?.status === "ready" ? t("ready") : t("degraded")}
              />
            </CardHeader>
            <CardContent>
              <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">{t("postgres")}</dt>
                  <dd>
                    <StatusPill
                      state={readiness.data?.checks.database.status === "up" ? "up" : "down"}
                      label={readiness.data?.checks.database.status ?? t("unknown")}
                    />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--text-muted)]">{t("valkey")}</dt>
                  <dd>
                    <StatusPill
                      state={readiness.data?.checks.valkey.status === "up" ? "up" : "down"}
                      label={readiness.data?.checks.valkey.status ?? t("unknown")}
                    />
                  </dd>
                </div>
              </dl>
              {readiness.error ? (
                <p className="mt-3 text-xs text-[var(--danger)]">{readiness.error}</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-3">
              <CardTitle>{t("thisPage")}</CardTitle>
              <StatusPill state="up" label={t("serverRendered")} />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-[var(--text-muted)]">{t("serverSideNote")}</p>
              <ul className="mt-3 space-y-1 text-sm">
                <li>
                  <a href="/healthz">{t("webHealth")}</a>
                </li>
                <li>
                  <a href="/api/healthz">{t("apiHealth")}</a>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </section>

      <section aria-labelledby="next-heading" className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle id="next-heading">{t("nextHeading")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-[var(--text-muted)]">
              <li>{t("next1")}</li>
              <li>{t("next2")}</li>
              <li>{t("next3")}</li>
            </ol>
          </CardContent>
        </Card>

        <EmptyState
          title={t("demoHeading")}
          description={t("demoBody")}
          action={
            process.env.NODE_ENV !== "production" ? (
              <Link
                href="/dev/ui"
                className="inline-flex h-10 items-center rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)] hover:opacity-90"
              >
                {t("demoLink")}
              </Link>
            ) : undefined
          }
        />
      </section>
    </div>
  );
}
