import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ThreadDetailResponse } from "@netmekan/contracts";
import { ThreadView } from "@/components/forum/thread-view";

type Props = { params: Promise<{ publicId: string; locale: string }> };

async function loadThread(publicId: string, locale: string): Promise<ThreadDetailResponse | null> {
  const api = process.env.API_INTERNAL_URL ?? "http://localhost:4000";
  try {
    const response = await fetch(
      `${api}/api/v1/forum/threads/${encodeURIComponent(publicId)}?locale=${locale}`,
      { next: { revalidate: 30 } },
    );
    if (!response.ok) return null;
    return (await response.json()) as ThreadDetailResponse;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { publicId, locale } = await params;
  const detail = await loadThread(publicId, locale);
  if (!detail) return { title: "Forum" };
  return {
    title: detail.thread.title,
    description: detail.thread.excerpt,
    alternates: { canonical: `/forum/t/${publicId}` },
  };
}

export default async function ThreadPage({ params }: Props) {
  const { publicId, locale } = await params;
  const detail = await loadThread(publicId, locale);
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  const jsonLd = detail
    ? {
        "@context": "https://schema.org",
        "@type": "DiscussionForumPosting",
        headline: detail.thread.title,
        articleBody: detail.thread.excerpt,
        datePublished: detail.thread.createdAt,
        dateModified: detail.thread.lastPostAt ?? detail.thread.createdAt,
        author: {
          "@type": "Person",
          name: detail.thread.author.displayName,
          url: `/u/${detail.thread.author.username}`,
        },
        interactionStatistic: [
          {
            "@type": "InteractionCounter",
            interactionType: "https://schema.org/CommentAction",
            userInteractionCount: detail.thread.replyCount,
          },
          {
            "@type": "InteractionCounter",
            interactionType: "https://schema.org/ViewAction",
            userInteractionCount: detail.thread.viewCount,
          },
        ],
      }
    : null;

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replaceAll("<", "\\u003c"),
          }}
        />
      ) : null}
      <ThreadView publicId={publicId} initial={detail} />
    </>
  );
}
