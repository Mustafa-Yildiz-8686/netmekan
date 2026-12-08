import { LessonViewPage } from "@/components/learn/learn-views";

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LessonViewPage lessonId={id} />;
}
