import { CinemaTitlePage } from "@/components/cinema/cinema-views";

export default async function CinemaTitlePageRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CinemaTitlePage slug={slug} />;
}
