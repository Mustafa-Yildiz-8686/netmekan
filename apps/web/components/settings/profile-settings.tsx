"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, Input, Textarea } from "@netmekan/ui";
import {
  ProfileUpdateSchema,
  type ProfileLink,
  type PublicProfile,
  type SessionResponse,
} from "@netmekan/contracts";
import { Link } from "@/i18n/navigation";
import { apiGet, apiPatch } from "@/lib/auth-client";
import { ImageUploader } from "./image-uploader";

export function ProfileSettings() {
  const t = useTranslations("Settings");
  const tAuth = useTranslations("Auth");
  const selectId = useId();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [pronouns, setPronouns] = useState("");
  const [location, setLocation] = useState("");
  const [website, setWebsite] = useState("");
  const [signature, setSignature] = useState("");
  const [links, setLinks] = useState<ProfileLink[]>([]);
  const [showOnlineStatus, setShowOnlineStatus] = useState(true);
  const [showLastSeen, setShowLastSeen] = useState(true);
  const [showFollowers, setShowFollowers] = useState(true);
  const [profileVisible, setProfileVisible] = useState(true);
  const [hideFromSearch, setHideFromSearch] = useState(false);
  const [dmPolicy, setDmPolicy] = useState<"everyone" | "following" | "nobody">("everyone");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    apiGet<SessionResponse>("/auth/session").then(async (session) => {
      if (!active) return;
      if (!session.ok || !session.data.user) {
        setUnauthenticated(true);
        return;
      }
      const result = await apiGet<PublicProfile>(
        `/users/${encodeURIComponent(session.data.user.username)}`,
      );
      if (!active || !result.ok) return;
      const value = result.data;
      setProfile(value);
      setDisplayName(value.displayName);
      setBio(value.bio ?? "");
      setPronouns(value.pronouns ?? "");
      setLocation(value.location ?? "");
      setWebsite(value.website ?? "");
      setSignature(value.signature ?? "");
      setLinks(value.links);
      setShowOnlineStatus(value.settings?.showOnlineStatus ?? true);
      setShowLastSeen(value.settings?.showLastSeen ?? true);
      setShowFollowers(value.settings?.showFollowers ?? true);
      setProfileVisible(value.settings?.profileVisible ?? true);
      setHideFromSearch(value.settings?.hideFromSearch ?? false);
      setDmPolicy(value.settings?.dmPolicy ?? "everyone");
    });
    return () => {
      active = false;
    };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const parsed = ProfileUpdateSchema.safeParse({
      displayName,
      bio: bio.trim() || null,
      pronouns: pronouns.trim() || null,
      location: location.trim() || null,
      website: website.trim() || null,
      signature: signature.trim() || null,
      links: links.filter((link) => link.label.trim() && link.url.trim()),
      showOnlineStatus,
      showLastSeen,
      showFollowers,
      profileVisible,
      hideFromSearch,
      dmPolicy,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? tAuth("genericError"));
      return;
    }

    setPending(true);
    const result = await apiPatch<PublicProfile>("/me/profile", parsed.data);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message || tAuth("genericError"));
      return;
    }
    setProfile(result.data);
    setSaved(true);
  }

  if (unauthenticated) {
    return (
      <p className="py-10 text-sm">
        <Link href="/login" className="text-[var(--link)] hover:underline">
          {tAuth("loginButton")}
        </Link>
      </p>
    );
  }

  if (!profile) {
    return <p className="py-10 text-sm text-[var(--text-muted)]">{t("description")}</p>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8 py-8">
      <div>
        <h1 className="text-2xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
      </div>

      <section className="grid gap-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-2">
        <ImageUploader
          purpose="avatar"
          label={t("avatar")}
          hint={t("avatarHint")}
          currentUrl={profile.avatarUrl}
          onUploaded={() => setSaved(false)}
        />
        <ImageUploader
          purpose="banner"
          label={t("banner")}
          hint={t("bannerHint")}
          currentUrl={profile.bannerUrl}
          onUploaded={() => setSaved(false)}
        />
      </section>

      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}
      {saved ? (
        <p
          role="status"
          className="rounded-[var(--radius-md)] bg-[var(--success)]/10 p-3 text-sm text-[var(--success)]"
        >
          {t("saved")}
        </p>
      ) : null}

      <form onSubmit={save} className="space-y-5" noValidate>
        <h2 className="text-lg font-bold tracking-tight">{t("publicProfile")}</h2>
        <Input
          label={t("displayName")}
          name="displayName"
          required
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
        <Textarea
          label={t("bio")}
          name="bio"
          rows={4}
          maxLength={500}
          hint={t("bioHint")}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
        />
        <Input
          label={t("pronouns")}
          name="pronouns"
          maxLength={40}
          value={pronouns}
          onChange={(event) => setPronouns(event.target.value)}
        />
        <Input
          label={t("location")}
          name="location"
          maxLength={80}
          value={location}
          onChange={(event) => setLocation(event.target.value)}
        />
        <Input
          label={t("website")}
          name="website"
          type="url"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
        />
        <Textarea
          label={t("signature")}
          name="signature"
          rows={2}
          maxLength={300}
          hint={t("signatureHint")}
          value={signature}
          onChange={(event) => setSignature(event.target.value)}
        />

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">{t("links")}</legend>
          {links.map((link, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
              <Input
                label={`${t("linkLabel")} ${index + 1}`}
                value={link.label}
                onChange={(event) =>
                  setLinks((current) =>
                    current.map((item, position) =>
                      position === index ? { ...item, label: event.target.value } : item,
                    ),
                  )
                }
              />
              <Input
                label={`${t("linkUrl")} ${index + 1}`}
                type="url"
                value={link.url}
                onChange={(event) =>
                  setLinks((current) =>
                    current.map((item, position) =>
                      position === index ? { ...item, url: event.target.value } : item,
                    ),
                  )
                }
              />
              <Button
                variant="ghost"
                className="self-end"
                onClick={() =>
                  setLinks((current) => current.filter((_, position) => position !== index))
                }
              >
                {tAuth("cancel")}
              </Button>
            </div>
          ))}
          {links.length < 5 ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setLinks((current) => [...current, { label: "", url: "" }])}
            >
              {t("addLink")}
            </Button>
          ) : null}
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-sm font-semibold">{t("privacy")}</legend>
          {(
            [
              { label: t("showOnline"), checked: showOnlineStatus, setter: setShowOnlineStatus },
              { label: t("showLastSeen"), checked: showLastSeen, setter: setShowLastSeen },
              { label: t("showFollowers"), checked: showFollowers, setter: setShowFollowers },
              { label: t("profileVisible"), checked: profileVisible, setter: setProfileVisible },
              { label: t("hideFromSearch"), checked: hideFromSearch, setter: setHideFromSearch },
            ] satisfies Array<{
              label: string;
              checked: boolean;
              setter: (value: boolean) => void;
            }>
          ).map((row) => (
            <label key={row.label} className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[var(--primary)]"
                checked={row.checked}
                onChange={(event) => row.setter(event.target.checked)}
              />
              <span>{row.label}</span>
            </label>
          ))}
        </fieldset>

        <div className="space-y-1.5">
          <label htmlFor={selectId} className="block text-sm font-medium">
            {t("dmPolicy")}
          </label>
          <select
            id={selectId}
            value={dmPolicy}
            onChange={(event) =>
              setDmPolicy(event.target.value as "everyone" | "following" | "nobody")
            }
            className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="everyone">{t("dmEveryone")}</option>
            <option value="following">{t("dmFollowing")}</option>
            <option value="nobody">{t("dmNobody")}</option>
          </select>
        </div>

        <Button type="submit" disabled={pending}>
          {t("save")}
        </Button>
      </form>
    </div>
  );
}
