"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@netmekan/ui";
import { NAV_ITEMS } from "./nav-items";

export function SideRail() {
  const t = useTranslations("Nav");
  const common = useTranslations("Common");
  const a11y = useTranslations("A11y");
  const pathname = usePathname();

  return (
    <aside className="hidden w-56 shrink-0 lg:block">
      <nav aria-label={a11y("mainNavigation")} className="sticky top-20">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.ready && pathname === item.href;

            if (!item.ready) {
              return (
                <li key={item.key}>
                  <span
                    aria-disabled="true"
                    title={common("comingSoon")}
                    className="flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm text-[var(--text-muted)] opacity-70"
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    <span>{t(item.key)}</span>
                    <span className="ml-auto rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide">
                      {common("soon")}
                    </span>
                  </span>
                </li>
              );
            }

            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
                    active
                      ? "bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-1)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]",
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {t(item.key)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
