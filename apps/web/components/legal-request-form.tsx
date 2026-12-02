"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, Input, Textarea } from "@netmekan/ui";
import { LegalRequestCreateSchema } from "@netmekan/contracts";
import { apiPost } from "@/lib/auth-client";

export function LegalRequestForm() {
  const t = useTranslations("Pages");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [url, setUrl] = useState("");
  const [claim, setClaim] = useState("");
  const [details, setDetails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = LegalRequestCreateSchema.safeParse({
      requesterName: name,
      requesterEmail: email,
      organization: organization.trim() || undefined,
      url,
      claim,
      details: details.trim() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("legalError"));
      return;
    }
    setPending(true);
    const result = await apiPost("/legal/5651", parsed.data);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message || t("legalError"));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <p
        role="status"
        className="mt-6 rounded-[var(--radius-md)] bg-[var(--success)]/10 p-4 text-sm text-[var(--success)]"
      >
        {t("legalSent")}
      </p>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="mt-6 space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
      noValidate
    >
      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}
      <Input
        label={t("legalName")}
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Input
        label={t("legalEmail")}
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Input
        label={t("legalOrg")}
        value={organization}
        onChange={(e) => setOrganization(e.target.value)}
      />
      <Input
        label={t("legalUrl")}
        type="url"
        required
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />
      <Textarea
        label={t("legalClaim")}
        rows={4}
        required
        value={claim}
        onChange={(e) => setClaim(e.target.value)}
      />
      <Textarea
        label={t("legalDetails")}
        rows={3}
        value={details}
        onChange={(e) => setDetails(e.target.value)}
      />
      <Button type="submit" disabled={pending}>
        {t("legalSubmit")}
      </Button>
    </form>
  );
}
