import { Bell, MessageCircle, Plus, Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Avatar, Button } from "@netmekan/ui";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher } from "./locale-switcher";
import { ThemeSwitcher } from "./theme-switcher";

export async function SiteHeader() {
  const t = await getTranslations("Nav");
  const common = await getTranslations("Common");

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur supports-[backdrop-filter]:bg-[var(--surface)]/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <Link
          href="/"
          className="flex shrink-0 items-baseline gap-2 rounded-[var(--radius-sm)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          <span aria-hidden="true" className="size-2.5 rounded-full bg-[var(--primary)]" />
          <span className="text-xl font-black tracking-tight text-[var(--text)]">netmekan</span>
          <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
            {common("tagline")}
          </span>
        </Link>

        <div className="mx-auto hidden w-full max-w-sm md:block">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              type="search"
              disabled
              aria-label={common("search")}
              placeholder={common("searchPlaceholder")}
              title={common("comingSoon")}
              className="h-9 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-2)] pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed disabled:opacity-70"
            />
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="secondary"
            size="sm"
            disabled
            title={common("comingSoon")}
            className="hidden sm:inline-flex"
          >
            <Plus aria-hidden="true" className="size-4" />
            {t("create")}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled
            title={common("comingSoon")}
            aria-label={t("messages")}
          >
            <MessageCircle aria-hidden="true" className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            disabled
            title={common("comingSoon")}
            aria-label={t("notifications")}
          >
            <Bell aria-hidden="true" className="size-4" />
          </Button>
          <ThemeSwitcher />
          <LocaleSwitcher />
          <span title={common("comingSoon")} className="ml-1 hidden sm:inline-flex">
            <Avatar fallback="N" size="sm" />
          </span>
        </div>
      </div>
    </header>
  );
}
