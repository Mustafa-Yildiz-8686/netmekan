import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("terms");

export default function TermsPage() {
  return <StaticPageView slug="terms" />;
}
