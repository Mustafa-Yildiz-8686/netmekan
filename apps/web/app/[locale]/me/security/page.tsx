import { getTranslations } from "next-intl/server";
import {
  DataExportForm,
  DeleteAccountForm,
  EmailChangeForm,
  UsernameChangeForm,
} from "@/components/auth/account-settings";
import { MfaPanel } from "@/components/auth/mfa-panel";
import { PasswordChangeForm } from "@/components/auth/password-change-form";
import { Link } from "@/i18n/navigation";

export default async function SecurityPage() {
  const t = await getTranslations("Auth");

  return (
    <div className="mx-auto max-w-2xl space-y-10 py-8">
      <div>
        <h1 className="text-2xl font-black tracking-tight">{t("securityTitle")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("securityDescription")}</p>
        <Link
          href="/me/sessions"
          className="mt-2 inline-block text-sm text-[var(--link)] hover:underline"
        >
          {t("sessionsLink")}
        </Link>
      </div>

      <MfaPanel />
      <hr className="border-[var(--border)]" />
      <PasswordChangeForm />
      <hr className="border-[var(--border)]" />
      <EmailChangeForm />
      <hr className="border-[var(--border)]" />
      <UsernameChangeForm />
      <hr className="border-[var(--border)]" />
      <DataExportForm />
      <hr className="border-[var(--border)]" />
      <DeleteAccountForm />
    </div>
  );
}
