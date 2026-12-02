import { getTranslations } from "next-intl/server";
import { SessionsPanel } from "@/components/auth/sessions-panel";

export default async function SessionsPage() {
  const t = await getTranslations("Auth");

  return (
    <div className="mx-auto max-w-2xl py-8">
      <h1 className="text-2xl font-black tracking-tight">{t("sessionsTitle")}</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{t("sessionsDescription")}</p>
      <div className="mt-6">
        <SessionsPanel />
      </div>
    </div>
  );
}
