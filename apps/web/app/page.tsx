import { HealthResponseSchema, ReadyResponseSchema } from "@netmekan/contracts";
import { fetchApi } from "@/lib/api";

// Render on every request: the page is a live health overview, not static HTML.
export const dynamic = "force-dynamic";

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

function formatUptime(seconds: number | undefined): string {
  if (seconds === undefined) return "—";
  if (seconds < 60) return `${Math.round(seconds)} sn`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} dk`;
  const hours = Math.floor(minutes / 60);
  return `${hours} sa ${minutes % 60} dk`;
}

export default async function HomePage() {
  const [health, readiness] = await Promise.all([
    fetchApi("/healthz", HealthResponseSchema),
    fetchApi("/readyz", ReadyResponseSchema),
  ]);

  const apiState = health.ok ? "up" : health.reachable ? "down" : "unknown";
  const readyState =
    readiness.data?.status === "ready" ? "up" : readiness.reachable ? "down" : "unknown";

  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--surface)] focus:px-4 focus:py-2 focus:shadow-lg"
      >
        İçeriğe geç
      </a>

      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-black tracking-tight">netmekan</span>
            <span className="hidden text-sm text-[var(--muted)] sm:inline">
              internetin ortak mekânı
            </span>
          </div>
          <StatusPill
            state={readyState}
            label={readyState === "up" ? "Sistem hazır" : "Kontrol ediliyor"}
          />
        </div>
      </header>

      <main id="main" className="mx-auto max-w-5xl px-6 py-12">
        <section aria-labelledby="welcome-heading" className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">
            Faz 0 · İskelet
          </p>
          <h1
            id="welcome-heading"
            className="mt-3 text-4xl font-black tracking-tight text-balance sm:text-5xl"
          >
            Merhaba, netmekan.
          </h1>
          <p className="mt-4 text-lg text-[var(--muted)]">
            Web, API, gerçek zamanlı servis ve arka plan işçisi ayakta. Bu sayfa, tarayıcının değil
            sunucunun API&apos;ye erişebildiğini gösterir.
          </p>
        </section>

        <section aria-labelledby="health-heading" className="mt-10">
          <h2 id="health-heading" className="text-lg font-bold">
            Servis durumu
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">API</h3>
                <StatusPill
                  state={apiState}
                  label={
                    apiState === "up" ? "çalışıyor" : apiState === "down" ? "hata" : "ulaşılamıyor"
                  }
                />
              </div>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--muted)]">Sürüm</dt>
                  <dd className="font-mono">{health.data?.version ?? "—"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--muted)]">Çalışma süresi</dt>
                  <dd className="font-mono">{formatUptime(health.data?.uptimeSeconds)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--muted)]">Adres</dt>
                  <dd className="font-mono text-xs">/api/v1</dd>
                </div>
              </dl>
              {health.error ? (
                <p className="mt-3 text-xs text-[var(--danger)]">{health.error}</p>
              ) : null}
            </article>

            <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">Bağımlılıklar</h3>
                <StatusPill
                  state={readyState}
                  label={readiness.data?.status === "ready" ? "hazır" : "eksik"}
                />
              </div>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--muted)]">PostgreSQL</dt>
                  <dd>
                    <StatusPill
                      state={readiness.data?.checks.database.status === "up" ? "up" : "down"}
                      label={readiness.data?.checks.database.status ?? "bilinmiyor"}
                    />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[var(--muted)]">Valkey</dt>
                  <dd>
                    <StatusPill
                      state={readiness.data?.checks.valkey.status === "up" ? "up" : "down"}
                      label={readiness.data?.checks.valkey.status ?? "bilinmiyor"}
                    />
                  </dd>
                </div>
              </dl>
              {readiness.error ? (
                <p className="mt-3 text-xs text-[var(--danger)]">{readiness.error}</p>
              ) : null}
            </article>

            <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">Bu sayfa</h3>
                <StatusPill state="up" label="sunucu tarafı" />
              </div>
              <p className="mt-4 text-sm text-[var(--muted)]">
                Next.js App Router, tek istekte sunucuda render edilir. API çağrısı tarayıcıdan
                değil, web sunucusundan yapılır.
              </p>
              <ul className="mt-3 space-y-1 text-sm">
                <li>
                  <a href="/healthz">Web sağlık kontrolü</a>
                </li>
                <li>
                  <a href="/api/healthz">API sağlık kontrolü</a>
                </li>
              </ul>
            </article>
          </div>
        </section>

        <section
          aria-labelledby="next-heading"
          className="mt-10 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-6"
        >
          <h2 id="next-heading" className="text-lg font-bold">
            Sırada ne var?
          </h2>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-[var(--muted)]">
            <li>Faz 1: tasarım sistemi, tema, iki dil (Türkçe/İngilizce) ve sayfa iskeleti.</li>
            <li>Faz 2: hesaplar, oturumlar, e-posta doğrulama ve iki adımlı giriş.</li>
            <li>Faz 3–4: profiller, medya, forum ve arama.</li>
          </ol>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-6 text-sm text-[var(--muted)]">
          <p>netmekan · Faz 0 iskeleti</p>
          <p>
            <span className="font-mono text-xs">pnpm dev</span> ile geliştirilir.
          </p>
        </div>
      </footer>
    </div>
  );
}
