"use client";

import { LogOut, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { SessionResponse } from "@netmekan/contracts";
import { Button } from "@netmekan/ui";
import { Link } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";

export function AuthStatus() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [user, setUser] = useState<SessionResponse["user"]>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    apiGet<SessionResponse>("/auth/session").then((result) => {
      if (active && result.ok) setUser(result.data.user);
    });
    return () => {
      active = false;
    };
  }, []);

  async function logout() {
    setPending(true);
    await apiPost("/auth/logout", {}, true);
    window.location.assign(`/${locale}`);
  }

  if (!user) {
    return (
      <div className="flex items-center gap-1">
        <Link
          href="/login"
          className="hidden rounded-[var(--radius-md)] px-2 py-1 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] sm:inline"
        >
          {t("loginLink")}
        </Link>
        <Link
          href="/register"
          className="inline-flex h-9 items-center rounded-[var(--radius-md)] bg-[var(--primary)] px-3 text-sm font-semibold text-[var(--primary-contrast)] hover:opacity-90"
        >
          {t("registerLink")}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <Link
        href="/me/security"
        className="hidden items-center gap-1.5 rounded-[var(--radius-md)] px-2 py-1 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-2)] sm:flex"
      >
        <UserRound aria-hidden="true" className="size-4" />
        {user.displayName}
      </Link>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("logout")}
        title={t("logout")}
        disabled={pending}
        onClick={logout}
      >
        <LogOut aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}
