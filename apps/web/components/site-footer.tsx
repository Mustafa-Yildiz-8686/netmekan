import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

const LINKS = [
  { key: "about", href: "/about" },
  { key: "contact", href: "/contact" },
  { key: "rules", href: "/rules" },
  { key: "privacy", href: "/privacy" },
  { key: "terms", href: "/terms" },
  { key: "cookies", href: "/cookies" },
  { key: "accessibility", href: "/accessibility" },
  { key: "credits", href: "/credits" },
  { key: "security", href: "/security" },
  { key: "faq", href: "/faq" },
  { key: "howItsBuilt", href: "/how-its-built" },
  { key: "legal", href: "/legal/5651" },
] as const;

export async function SiteFooter() {
  const t = await getTranslations("Footer");
  const a11y = await getTranslations("A11y");

  return (
    <footer className="mt-12 border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-7xl px-4 py-8">
        <nav aria-label={a11y("footerNavigation")}>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {LINKS.map((link) => (
              <li key={link.key}>
                <Link
                  href={link.href}
                  className="text-[var(--text-muted)] underline-offset-4 hover:text-[var(--text)] hover:underline"
                >
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-6 flex flex-col gap-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>{t("copyright")}</p>
          <p>{t("madeWith")}</p>
        </div>
      </div>
    </footer>
  );
}
