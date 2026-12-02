import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function pageMetadata(
  locale: string,
  titleKey: string,
  descriptionKey: string,
  path: string,
): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "Pages" });
  return {
    title: t(titleKey),
    description: t(descriptionKey),
    alternates: {
      canonical: `/${locale}${path}`,
      languages: {
        tr: `/tr${path}`,
        en: `/en${path}`,
        "x-default": `/tr${path}`,
      },
    },
  };
}
