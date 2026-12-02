import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { DevUiShowcase } from "./showcase";

export const dynamic = "force-dynamic";

export default async function DevUiPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const t = await getTranslations("DevUi");

  return (
    <div className="space-y-8">
      <header className="border-b border-[var(--border)] pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">
          /dev/ui
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-3 text-[var(--text-muted)]">{t("description")}</p>
      </header>
      <DevUiShowcase />
    </div>
  );
}
