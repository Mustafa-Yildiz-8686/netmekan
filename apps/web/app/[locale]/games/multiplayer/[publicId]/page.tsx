import { MatchBoard } from "@/components/games/multiplayer";

export default async function MatchPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return <MatchBoard publicId={publicId} />;
}
