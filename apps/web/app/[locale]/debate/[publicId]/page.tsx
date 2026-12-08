import { DebateDetailView } from "@/components/polls/debate-views";

export default async function DebateDetailPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return <DebateDetailView publicId={publicId} />;
}
