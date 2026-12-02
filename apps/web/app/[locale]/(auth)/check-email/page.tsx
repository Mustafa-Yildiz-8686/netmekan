import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function CheckEmailPage() {
  const t = await getTranslations("Auth");

  return (
    <div className="mx-auto max-w-md py-8">
      <h1 className="text-2xl font-black tracking-tight">{t("checkEmailTitle")}</h1>
      <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">{t("checkEmailBody")}</p>
      <Link
        href="/login"
        className="mt-6 inline-flex h-10 items-center rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)]"
      >
        {t("checkEmailLogin")}
      </Link>
    </div>
  );
}
