import { ListingPage } from "@/components/market/market-views";

export default async function ListingDetailPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  return <ListingPage publicId={publicId} />;
}
