import { SozlukTopic } from "@/components/sozluk/sozluk-topic";

export default async function SozlukTopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <SozlukTopic slug={slug} />;
}
