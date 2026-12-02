import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("credits");

export default function CreditsPage() {
  return <StaticPageView slug="credits" />;
}
