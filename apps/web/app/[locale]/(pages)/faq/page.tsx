import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("faq");

export default function FaqPage() {
  return <StaticPageView slug="faq" />;
}
