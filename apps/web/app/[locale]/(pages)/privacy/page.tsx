import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("privacy");

export default function PrivacyPage() {
  return <StaticPageView slug="privacy" />;
}
