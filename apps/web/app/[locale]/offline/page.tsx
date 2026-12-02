import { getTranslations } from "next-intl/server";

export default async function OfflinePage() {
  const t = await getTranslations("Offline");
  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-4 py-16">
      <h1 className="text-2xl font-black tracking-tight">{t("title")}</h1>
      <p className="text-sm text-[var(--text-muted)]">{t("body")}</p>
      <a
        href="."
        className="inline-flex h-10 items-center rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)]"
      >
        {t("retry")}
      </a>
    </div>
  );
}
