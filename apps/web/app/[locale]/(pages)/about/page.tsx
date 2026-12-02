import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("about");

export default function AboutPage() {
  return <StaticPageView slug="about" />;
}
