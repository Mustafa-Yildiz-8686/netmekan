import { getTranslations } from "next-intl/server";
import { Button, Input, Textarea } from "@netmekan/ui";
import { STATIC_PAGES, type StaticSlug } from "@/lib/static-pages";

function ContactPlaceholder({
  title,
  description,
  disabledLabel,
  nameLabel,
  emailLabel,
  messageLabel,
}: {
  title: string;
  description: string;
  disabledLabel: string;
  nameLabel: string;
  emailLabel: string;
  messageLabel: string;
}) {
  return (
    <fieldset
      disabled
      aria-describedby="contact-notice"
      className="mt-6 space-y-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5"
    >
      <legend className="px-1 text-sm font-semibold">{title}</legend>
      <p
        id="contact-notice"
        className="rounded-[var(--radius-md)] bg-[var(--surface-2)] p-3 text-sm text-[var(--text-muted)]"
      >
        {description}
      </p>
      <Input label={nameLabel} name="name" autoComplete="name" hint={disabledLabel} />
      <Input
        label={emailLabel}
        name="email"
        type="email"
        autoComplete="email"
        hint={disabledLabel}
      />
      <Textarea label={messageLabel} name="message" hint={disabledLabel} />
      <Button type="submit" disabled>
        {disabledLabel}
      </Button>
    </fieldset>
  );
}

function StatusLinks({
  note,
  web,
  api,
  ready,
}: {
  note: string;
  web: string;
  api: string;
  ready: string;
}) {
  return (
    <div className="mt-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5">
      <p className="font-semibold">{note}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        <li>
          <a href="/healthz">{web}</a>
        </li>
        <li>
          <a href="/api/healthz">{api}</a>
        </li>
        <li>
          <a href="/api/readyz">{ready}</a>
        </li>
      </ul>
    </div>
  );
}

export async function StaticPageView({ slug }: { slug: StaticSlug }) {
  const page = STATIC_PAGES[slug];
  const t = await getTranslations("Pages");
  const common = await getTranslations("Common");

  return (
    <article className="mx-auto max-w-3xl">
      <header className="border-b border-[var(--border)] pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">
          {common("appName")}
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-balance sm:text-4xl">
          {t(page.titleKey)}
        </h1>
        <p className="mt-3 text-lg text-[var(--text-muted)]">{t(page.descriptionKey)}</p>
      </header>

      {page.draft ? (
        <div
          role="note"
          className="mt-6 rounded-[var(--radius-md)] border border-[var(--warning)]/40 bg-[var(--warning)]/10 p-4 text-sm"
        >
          <strong className="font-semibold">{common("draft")}:</strong> {t("draftNotice")}
        </div>
      ) : null}

      {slug === "contact" ? (
        <ContactPlaceholder
          title={t("contactTitle")}
          description={t("contactNotice")}
          disabledLabel={t("contactDisabled")}
          nameLabel={t("contactNameLabel")}
          emailLabel={t("contactEmailLabel")}
          messageLabel={t("contactMessageLabel")}
        />
      ) : null}

      {slug === "status" ? (
        <StatusLinks
          note={t("statusNote")}
          web={t("statusWeb")}
          api={t("statusApi")}
          ready={t("statusReady")}
        />
      ) : null}

      {slug !== "contact" && slug !== "status" ? (
        <p className="mt-6 text-base leading-7 text-[var(--text)]">{t(page.bodyKey)}</p>
      ) : null}
    </article>
  );
}
