import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("security");

export default function SecurityPage() {
  return <StaticPageView slug="security" />;
}
