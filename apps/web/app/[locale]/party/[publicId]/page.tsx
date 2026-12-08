import { PartyPage } from "@/components/cinema/cinema-views";

export default async function PartyRoute({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return <PartyPage publicId={publicId} />;
}
