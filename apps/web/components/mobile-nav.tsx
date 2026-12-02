"use client";

import { Bell, Home, Menu, MessageCircle, MessagesSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@netmekan/ui";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@netmekan/ui";
import { LocaleSwitcher } from "./locale-switcher";
import { NAV_ITEMS } from "./nav-items";
import { ThemeSwitcher } from "./theme-switcher";

export function MobileNav() {
  const t = useTranslations("Nav");
  const common = useTranslations("Common");
  const a11y = useTranslations("A11y");
  const pathname = usePathname();

  return (
    <nav
      aria-label={a11y("mobileNavigation")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        <li>
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium",
              pathname === "/" ? "text-[var(--primary)]" : "text-[var(--text-muted)]",
            )}
          >
            <Home aria-hidden="true" className="size-5" />
            {t("home")}
          </Link>
        </li>
        <li>
          <span
            aria-disabled="true"
            title={common("comingSoon")}
            className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-[var(--text-muted)] opacity-60"
          >
            <MessagesSquare aria-hidden="true" className="size-5" />
            {t("forum")}
          </span>
        </li>
        <li>
          <span
            aria-disabled="true"
            title={common("comingSoon")}
            className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-[var(--text-muted)] opacity-60"
          >
            <MessageCircle aria-hidden="true" className="size-5" />
            {t("chat")}
          </span>
        </li>
        <li>
          <span
            aria-disabled="true"
            title={common("comingSoon")}
            className="flex flex-col items-center gap-0.5 py-2 text-[10px] text-[var(--text-muted)] opacity-60"
          >
            <Bell aria-hidden="true" className="size-5" />
            {t("notifications")}
          </span>
        </li>
        <li>
          <Dialog>
            <DialogTrigger asChild>
              <button
                type="button"
                className="flex w-full flex-col items-center gap-0.5 py-2 text-[10px] text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                <Menu aria-hidden="true" className="size-5" />
                {t("menu")}
              </button>
            </DialogTrigger>
            <DialogContent className="inset-y-0 left-auto right-0 top-0 h-full max-h-none w-[min(20rem,85vw)] max-w-none translate-x-0 translate-y-0 rounded-none border-l p-5">
              <DialogTitle className="sr-only">{t("menu")}</DialogTitle>
              <DialogDescription className="sr-only">{t("mobile")}</DialogDescription>
              <div className="mb-6 flex items-center gap-2">
                <span aria-hidden="true" className="size-2.5 rounded-full bg-[var(--primary)]" />
                <span className="text-lg font-black tracking-tight">netmekan</span>
              </div>
              <nav aria-label={a11y("mainNavigation")}>
                <ul className="space-y-1">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    if (!item.ready) {
                      return (
                        <li key={item.key}>
                          <span
                            aria-disabled="true"
                            className="flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm text-[var(--text-muted)] opacity-70"
                          >
                            <Icon aria-hidden="true" className="size-4" />
                            {t(item.key)}
                            <span className="ml-auto rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] uppercase tracking-wide">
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
                          className="flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
                        >
                          <Icon aria-hidden="true" className="size-4" />
                          {t(item.key)}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
              <div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4">
                <ThemeSwitcher />
                <LocaleSwitcher />
              </div>
            </DialogContent>
          </Dialog>
        </li>
      </ul>
    </nav>
  );
}
