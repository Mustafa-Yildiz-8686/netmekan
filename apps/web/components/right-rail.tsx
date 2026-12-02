import { Activity, TrendingUp, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Avatar, Card, CardContent, CardHeader, CardTitle } from "@netmekan/ui";
import { Link } from "@/i18n/navigation";

export async function RightRail() {
  const t = await getTranslations("Rail");

  return (
    <aside className="hidden w-72 shrink-0 xl:block">
      <div className="sticky top-20 space-y-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Users aria-hidden="true" className="size-4 text-[var(--primary)]" />
              {t("onlineTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div aria-hidden="true" className="flex -space-x-2">
              <Avatar fallback="N" size="sm" />
              <Avatar fallback="M" size="sm" />
              <Avatar fallback="A" size="sm" />
            </div>
            <p className="text-sm text-[var(--text-muted)]">{t("onlineBody")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <TrendingUp aria-hidden="true" className="size-4 text-[var(--accent)]" />
              {t("trendingTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-[var(--text-muted)]">{t("trendingBody")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Activity aria-hidden="true" className="size-4 text-[var(--success)]" />
              {t("statusTitle")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-[var(--text-muted)]">{t("statusBody")}</p>
            <Link
              href="/status"
              className="text-sm font-semibold text-[var(--link)] underline-offset-4 hover:underline"
            >
              {t("statusLink")}
            </Link>
          </CardContent>
        </Card>
      </div>
    </aside>
  );
}
