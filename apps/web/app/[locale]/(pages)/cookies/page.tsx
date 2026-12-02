import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("cookies");

export default function CookiesPage() {
  return <StaticPageView slug="cookies" />;
}
