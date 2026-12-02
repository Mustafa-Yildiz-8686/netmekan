import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("how-its-built");

export default function HowItsBuiltPage() {
  return <StaticPageView slug="how-its-built" />;
}
