import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("status");

export default function StatusPage() {
  return <StaticPageView slug="status" />;
}
