import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { STATIC_PAGES, type StaticSlug } from "@/lib/static-pages";

export function staticPageMetadata(slug: StaticSlug) {
  return async function generateMetadata({
    params,
  }: {
    params: Promise<{ locale: string }>;
  }): Promise<Metadata> {
    const { locale } = await params;
    const page = STATIC_PAGES[slug];
    return pageMetadata(locale, page.titleKey, page.descriptionKey, `/${slug}`);
  };
}
