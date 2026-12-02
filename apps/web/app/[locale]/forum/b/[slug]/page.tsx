import { BoardView } from "@/components/forum/board-view";

export default async function BoardPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BoardView slug={slug} />;
}
