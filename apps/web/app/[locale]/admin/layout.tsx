import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

const NAV = [
  ["dashboard", "/admin"],
  ["reports", "/admin/reports"],
  ["held", "/admin/held"],
  ["filters", "/admin/filters"],
  ["users", "/admin/users"],
  ["flags", "/admin/flags"],
  ["news", "/admin/news"],
  ["newsletter", "/admin/newsletter"],
  ["audit", "/admin/audit"],
  ["legal", "/admin/legal"],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("Admin");
  const cookie = (await headers()).get("cookie") ?? "";
  const api = process.env.API_INTERNAL_URL ?? "http://localhost:4000";
  const response = await fetch(`${api}/api/v1/admin/dashboard`, {
    headers: { cookie },
    cache: "no-store",
  });
  if (!response.ok) notFound();

  return (
    <div className="grid gap-6 py-6 lg:grid-cols-[14rem_1fr]">
      <aside>
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3">
          <p className="px-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
            {t("title")}
          </p>
          <nav className="mt-2 space-y-1">
            {NAV.map(([key, href]) => (
              <Link
                key={key}
                href={href}
                className="block rounded-[var(--radius-md)] px-2 py-1.5 text-sm text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
              >
                {t(key)}
              </Link>
            ))}
          </nav>
          <Link
            href="/"
            className="mt-3 block border-t border-[var(--border)] px-2 pt-2 text-xs text-[var(--link)] hover:underline"
          >
            {t("backSite")}
          </Link>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
