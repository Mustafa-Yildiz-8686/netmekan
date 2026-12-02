import { StaticPageView } from "@/components/static-page-view";
import { staticPageMetadata } from "@/lib/static-metadata";

export const generateMetadata = staticPageMetadata("contact");

export default function ContactPage() {
  return <StaticPageView slug="contact" />;
}
