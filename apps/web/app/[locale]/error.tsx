"use client";

import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import { Link } from "@/i18n/navigation";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("Errors");
  const common = useTranslations("Common");

  return (
    <div className="mx-auto max-w-xl py-12 text-center">
      <p className="text-sm font-semibold text-[var(--danger)]">500</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight">{t("serverErrorTitle")}</h1>
      <p className="mt-3 text-[var(--text-muted)]">{t("serverErrorBody")}</p>
      <div className="mt-6 flex justify-center gap-3">
        <Button onClick={reset}>{t("tryAgain")}</Button>
        <Link
          href="/"
          className="inline-flex h-10 items-center rounded-[var(--radius-md)] border border-[var(--border)] px-4 text-sm font-semibold"
        >
          {common("backHome")}
        </Link>
      </div>
    </div>
  );
}
