import { Bell, MessageCircle, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@netmekan/ui";
import { Link } from "@/i18n/navigation";
import { AuthStatus } from "./auth/auth-status";
import { LocaleSwitcher } from "./locale-switcher";
import { SearchBox } from "./search-box";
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
          <SearchBox />
        </div>

        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/forum/new"
            className="hidden h-8 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold hover:bg-[var(--surface-2)] sm:inline-flex"
          >
            <Plus aria-hidden="true" className="size-4" />
            {t("create")}
          </Link>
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
          <div className="ml-1">
            <AuthStatus />
          </div>
        </div>
      </div>
    </header>
  );
}
