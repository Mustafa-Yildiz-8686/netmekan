"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { setCookie } from "@/lib/theme";
import { Button } from "@netmekan/ui";

const OPTIONS = [
  { locale: "tr", short: "TR" },
  { locale: "en", short: "EN" },
] as const;

export function LocaleSwitcher() {
  const a11y = useTranslations("A11y");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function switchTo(next: (typeof OPTIONS)[number]["locale"]) {
    if (next === locale || pending) return;
    setCookie("nm_locale", next);
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  }

  return (
    <div
      role="group"
      aria-label={a11y("languageSwitcher")}
      className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--border)] p-0.5"
    >
      {OPTIONS.map((option) => {
        const active = option.locale === locale;
        return (
          <Button
            key={option.locale}
            variant={active ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={active}
            disabled={pending}
            onClick={() => switchTo(option.locale)}
            className="h-7 px-2 text-xs"
          >
            {option.short}
            <span className="sr-only">{option.locale === "tr" ? " Türkçe" : " English"}</span>
          </Button>
        );
      })}
    </div>
  );
}
