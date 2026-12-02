import type { Metadata } from "next";
import { SearchView } from "@/components/forum/search-view";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  return <SearchView initialQuery={q ?? ""} />;
}
