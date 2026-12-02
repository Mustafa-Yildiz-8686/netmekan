import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("rules");

export default function RulesPage() {
  return <StaticPageView slug="rules" />;
}
