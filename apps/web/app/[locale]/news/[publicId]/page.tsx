import { NewsDetail } from "@/components/news/news-detail";

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return <NewsDetail publicId={publicId} />;
}
