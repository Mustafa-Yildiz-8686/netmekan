import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ToastProvider } from "@netmekan/ui";
import { MobileNav } from "@/components/mobile-nav";
import { RealtimeProvider } from "@/components/realtime-provider";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { RightRail } from "@/components/right-rail";
import { SideRail } from "@/components/side-rail";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { routing } from "@/i18n/routing";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Pick<Props, "params">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const t = await getTranslations({ locale, namespace: "Meta" });
  return {
    title: {
      default: t("siteTitle"),
      template: "%s · netmekan",
    },
    description: t("siteDescription"),
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const messages = await getMessages();
  const common = await getTranslations({ locale, namespace: "Common" });

  const clientMessages = {
    Common: messages.Common,
    Nav: messages.Nav,
    Theme: messages.Theme,
    Rail: messages.Rail,
    A11y: messages.A11y,
    Errors: messages.Errors,
    Auth: messages.Auth,
    Pages: messages.Pages,
    Forum: messages.Forum,
    Notifications: messages.Notifications,
    Admin: messages.Admin,
    Chat: messages.Chat,
    News: messages.News,
    Newsletter: messages.Newsletter,
    Sozluk: messages.Sozluk,
    Polls: messages.Polls,
    Debate: messages.Debate,
    Games: messages.Games,
    Matches: messages.Matches,
    Learn: messages.Learn,
    Events: messages.Events,
    Groups: messages.Groups,
    Market: messages.Market,
    Cinema: messages.Cinema,
    Ai: messages.Ai,
    Push: messages.Push,
    Report: messages.Report,
    Profile: messages.Profile,
    Members: messages.Members,
    Dashboard: messages.Dashboard,
    Settings: messages.Settings,
    DevUi: messages.DevUi,
  };

  return (
    <NextIntlClientProvider locale={locale} messages={clientMessages} timeZone="Europe/Istanbul">
      <ToastProvider closeLabel={common("close")}>
        <RealtimeProvider>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-[var(--surface)] focus:px-4 focus:py-2 focus:shadow-[var(--shadow-2)]"
          >
            {common("skipToContent")}
          </a>
          <div className="flex min-h-screen flex-col">
            <SiteHeader />
            <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6">
              <SideRail />
              <main id="main" className="min-w-0 flex-1 pb-20 md:pb-0">
                {children}
              </main>
              <RightRail />
            </div>
            <SiteFooter />
            <MobileNav />
          </div>
          <ServiceWorkerRegister />
        </RealtimeProvider>
      </ToastProvider>
    </NextIntlClientProvider>
  );
}
