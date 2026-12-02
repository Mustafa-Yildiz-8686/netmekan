import type { MetadataRoute } from "next";

const STATIC_PATHS = [
  "",
  "/about",
  "/contact",
  "/rules",
  "/privacy",
  "/terms",
  "/cookies",
  "/accessibility",
  "/credits",
  "/faq",
  "/security",
  "/status",
  "/how-its-built",
  "/legal/5651",
  "/forum",
  "/members",
];

export const revalidate = 3600;

function baseUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = baseUrl();
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const path of STATIC_PATHS) {
    entries.push({
      url: `${base}/tr${path}`,
      lastModified: now,
      changeFrequency: path === "" || path === "/forum" ? "daily" : "monthly",
      priority: path === "" ? 1 : 0.6,
      alternates: { languages: { tr: `${base}/tr${path}`, en: `${base}/en${path}` } },
    });
    entries.push({
      url: `${base}/en${path}`,
      lastModified: now,
      changeFrequency: path === "" || path === "/forum" ? "daily" : "monthly",
      priority: path === "" ? 1 : 0.6,
      alternates: { languages: { tr: `${base}/tr${path}`, en: `${base}/en${path}` } },
    });
  }

  try {
    const api = process.env.API_INTERNAL_URL ?? "http://localhost:4000";
    const [categoryResponse, latestResponse] = await Promise.all([
      fetch(`${api}/api/v1/forum/categories?locale=tr`, { next: { revalidate: 3600 } }),
      fetch(`${api}/api/v1/forum/latest?locale=tr&limit=100`, { next: { revalidate: 3600 } }),
    ]);
    if (categoryResponse.ok && latestResponse.ok) {
      const categories = (await categoryResponse.json()) as {
        categories: Array<{ boards: Array<{ slug: string }> }>;
      };
      for (const category of categories.categories) {
        for (const board of category.boards) {
          for (const locale of ["tr", "en"]) {
            entries.push({
              url: `${base}/${locale}/forum/b/${board.slug}`,
              lastModified: now,
              changeFrequency: "daily",
              priority: 0.5,
            });
          }
        }
      }
      const latest = (await latestResponse.json()) as {
        items: Array<{ publicId: string; lastPostAt: string | null }>;
      };
      for (const thread of latest.items) {
        entries.push({
          url: `${base}/tr/forum/t/${thread.publicId}`,
          lastModified: thread.lastPostAt ? new Date(thread.lastPostAt) : now,
          changeFrequency: "weekly",
          priority: 0.7,
        });
      }
    }
  } catch {
    // The API may be unavailable at build/request time; the static sitemap is
    // still valid and a later revalidation adds forum URLs.
  }

  return entries;
}
