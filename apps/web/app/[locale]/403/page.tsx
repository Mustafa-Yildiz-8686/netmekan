import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function ForbiddenPage() {
  const t = await getTranslations("Errors");
  const common = await getTranslations("Common");

  return (
    <div className="mx-auto max-w-xl py-12 text-center">
      <p className="text-sm font-semibold text-[var(--danger)]">403</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight">{t("forbiddenTitle")}</h1>
      <p className="mt-3 text-[var(--text-muted)]">{t("forbiddenBody")}</p>
      <Link
        href="/"
        className="mt-6 inline-flex h-10 items-center rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)]"
      >
        {common("backHome")}
      </Link>
    </div>
  );
}
