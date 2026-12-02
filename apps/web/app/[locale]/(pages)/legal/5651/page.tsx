import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { pageMetadata } from "@/lib/metadata";
import { LegalRequestForm } from "@/components/legal-request-form";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata(locale, "legal5651Title", "legal5651Description", "/legal/5651");
}

export default async function Legal5651Page() {
  const t = await getTranslations("Pages");
  const common = await getTranslations("Common");

  return (
    <article className="mx-auto max-w-3xl">
      <header className="border-b border-[var(--border)] pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">
          {common("appName")}
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-balance sm:text-4xl">
          {t("legal5651Title")}
        </h1>
        <p className="mt-3 text-lg text-[var(--text-muted)]">{t("legal5651Description")}</p>
      </header>
      <div
        role="note"
        className="mt-6 rounded-[var(--radius-md)] border border-[var(--warning)]/40 bg-[var(--warning)]/10 p-4 text-sm"
      >
        <strong className="font-semibold">{common("draft")}:</strong> {t("draftNotice")}
      </div>
      <div className="mt-6 space-y-4 text-base leading-7">
        {t("legal5651Body")
          .split("\n\n")
          .map((paragraph) => (
            <p key={paragraph.slice(0, 40)}>{paragraph}</p>
          ))}
      </div>
      <LegalRequestForm />
    </article>
  );
}
