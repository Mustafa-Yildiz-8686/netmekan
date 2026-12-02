import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("accessibility");

export default function AccessibilityPage() {
  return <StaticPageView slug="accessibility" />;
}
