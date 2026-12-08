import { getTranslations } from "next-intl/server";
import { NewsletterForm } from "@/components/news/newsletter-form";

export default async function NewsletterPage() {
  const t = await getTranslations("Newsletter");
  return (
    <div className="mx-auto max-w-xl py-12">
      <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
      <div className="mt-6">
        <NewsletterForm />
      </div>
    </div>
  );
}
