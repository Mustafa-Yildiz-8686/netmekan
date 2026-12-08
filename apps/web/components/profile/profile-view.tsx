"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { PublicProfile } from "@netmekan/contracts";
import { Link, useRouter } from "@/i18n/navigation";
import { apiDelete, apiGet, apiPost, type ApiFailure } from "@/lib/auth-client";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toLocaleUpperCase("tr-TR");
}

export function ProfileView({
  username,
  initial,
}: {
  username: string;
  initial?: PublicProfile | null;
}) {
  const t = useTranslations("Profile");
  const tChat = useTranslations("Chat");
  const locale = useLocale();
  const router = useRouter();
  const [profile, setProfile] = useState<PublicProfile | null>(initial ?? null);
  const [error, setError] = useState<ApiFailure | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => {
    const result = await apiGet<PublicProfile>(`/users/${encodeURIComponent(username)}`);
    if (result.ok) {
      setProfile(result.data);
      setError(null);
    } else {
      setError(result.error);
    }
  }, [username]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(path: string, method: "POST" | "DELETE") {
    if (!profile) return;
    setPending(true);
    const result = method === "POST" ? await apiPost(path, {}, true) : await apiDelete(path);
    setPending(false);
    if (!result.ok) {
      if (result.error.status === 401) {
        window.location.assign(`/${locale}/login`);
        return;
      }
      setError(result.error);
      return;
    }
    await load();
  }

  async function openDm() {
    if (!profile) return;
    setPending(true);
    const result = await apiPost<{ id: string }>("/chat/dm", { userId: profile.id }, true);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.push(`/chat?c=${result.data.id}`);
  }

  const dateFormatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
  });

  if (error?.status === 404) {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <h1 className="text-2xl font-black tracking-tight">{t("notFound")}</h1>
      </div>
    );
  }

  if (!profile) {
    return <p className="py-10 text-sm text-[var(--text-muted)]">{t("about")}…</p>;
  }

  return (
    <div className="mx-auto max-w-3xl">
      {profile.bannerUrl ? (
        <Image
          src={profile.bannerUrl}
          alt=""
          width={1600}
          height={500}
          unoptimized
          className="h-36 w-full rounded-[var(--radius-lg)] border border-[var(--border)] object-cover sm:h-48"
          priority
        />
      ) : (
        <div className="h-24 w-full rounded-[var(--radius-lg)] bg-gradient-to-r from-[var(--primary)]/30 via-[var(--surface-2)] to-[var(--accent)]/30 sm:h-32" />
      )}

      <div className="mt-[-2.5rem] flex flex-wrap items-end justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-end gap-3">
          <div className="relative flex size-20 items-center justify-center overflow-hidden rounded-full border-4 border-[var(--bg)] bg-[var(--surface-2)] text-xl font-black text-[var(--text-muted)] sm:size-24">
            {profile.avatarUrl ? (
              <Image
                src={profile.avatarUrl}
                alt={profile.displayName}
                width={128}
                height={128}
                unoptimized
                className="size-full object-cover"
              />
            ) : (
              initials(profile.displayName)
            )}
          </div>
          <div className="pb-1">
            <h1 className="text-2xl font-black tracking-tight">{profile.displayName}</h1>
            <p className="text-sm text-[var(--text-muted)]">@{profile.username}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pb-1">
          {profile.viewer.isSelf ? (
            <Link
              href="/me/settings"
              className="inline-flex h-10 items-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold hover:bg-[var(--surface-2)]"
            >
              {t("editProfile")}
            </Link>
          ) : (
            <>
              <Button
                variant={profile.viewer.isFollowing ? "secondary" : "primary"}
                disabled={pending}
                onClick={() =>
                  act(`/users/${profile.id}/follow`, profile.viewer.isFollowing ? "DELETE" : "POST")
                }
              >
                {profile.viewer.isFollowing ? t("unfollow") : t("follow")}
              </Button>
              {profile.viewer.canDm ? (
                <Button variant="secondary" disabled={pending} onClick={openDm}>
                  {tChat("newDm")}
                </Button>
              ) : null}
              <Button
                variant="secondary"
                disabled={pending}
                onClick={() =>
                  act(`/users/${profile.id}/mute`, profile.viewer.isMuted ? "DELETE" : "POST")
                }
              >
                {profile.viewer.isMuted ? t("unmute") : t("mute")}
              </Button>
              <Button
                variant="danger"
                disabled={pending}
                onClick={() =>
                  act(
                    `/users/${profile.id}/block`,
                    profile.viewer.isBlockedByMe ? "DELETE" : "POST",
                  )
                }
              >
                {profile.viewer.isBlockedByMe ? t("unblock") : t("block")}
              </Button>
            </>
          )}
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="mx-4 mt-4 rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)] sm:mx-6"
        >
          {error.message}
        </p>
      ) : null}

      <div className="mt-6 grid gap-6 px-4 sm:px-6 md:grid-cols-[1fr_16rem]">
        <section className="space-y-4">
          <div className="flex flex-wrap gap-4 text-sm">
            <span>
              <strong className="font-semibold">{profile.stats.followers}</strong>{" "}
              <span className="text-[var(--text-muted)]">{t("statsFollowers")}</span>
            </span>
            <span>
              <strong className="font-semibold">{profile.stats.following}</strong>{" "}
              <span className="text-[var(--text-muted)]">{t("statsFollowing")}</span>
            </span>
            <span>
              <strong className="font-semibold">{profile.stats.posts}</strong>{" "}
              <span className="text-[var(--text-muted)]">{t("statsPosts")}</span>
            </span>
          </div>

          {profile.bio ? (
            <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <h2 className="text-sm font-semibold">{t("about")}</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--text)]">
                {profile.bio}
              </p>
            </div>
          ) : null}

          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="text-sm font-semibold">{t("activity")}</h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">{t("noActivity")}</p>
          </div>

          {profile.signature ? (
            <p className="border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
              {profile.signature}
            </p>
          ) : null}
        </section>

        <aside className="space-y-3 text-sm">
          <dl className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between gap-2 py-1">
              <dt className="text-[var(--text-muted)]">{t("trustLevel")}</dt>
              <dd className="font-semibold">TL{profile.trustLevel}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-1">
              <dt className="text-[var(--text-muted)]">{t("reputation")}</dt>
              <dd className="font-semibold">{profile.reputation}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-1">
              <dt className="text-[var(--text-muted)]">{t("joined")}</dt>
              <dd>{dateFormatter.format(new Date(profile.createdAt))}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 py-1">
              <dt className="text-[var(--text-muted)]">{t("lastSeen")}</dt>
              <dd>
                {profile.online
                  ? t("online")
                  : profile.lastSeenAt
                    ? dateFormatter.format(new Date(profile.lastSeenAt))
                    : t("offline")}
              </dd>
            </div>
            {profile.location ? (
              <div className="flex items-center justify-between gap-2 py-1">
                <dt className="text-[var(--text-muted)]">{t("location")}</dt>
                <dd>{profile.location}</dd>
              </div>
            ) : null}
            {profile.pronouns ? (
              <div className="flex items-center justify-between gap-2 py-1">
                <dt className="text-[var(--text-muted)]">{t("pronouns")}</dt>
                <dd>{profile.pronouns}</dd>
              </div>
            ) : null}
          </dl>

          {profile.website ? (
            <a
              href={profile.website}
              target="_blank"
              rel="nofollow noopener noreferrer me"
              className="block truncate rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--link)] hover:underline"
            >
              {profile.website}
            </a>
          ) : null}

          {profile.links.length > 0 ? (
            <ul className="space-y-1">
              {profile.links.map((link) => (
                <li key={`${link.label}-${link.url}`}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="nofollow noopener noreferrer"
                    className="block truncate rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--link)] hover:underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}

          {!profile.viewer.isSelf && profile.viewer.isBlockedByMe ? (
            <p className="rounded-[var(--radius-md)] bg-[var(--surface-2)] p-3 text-xs text-[var(--text-muted)]">
              {t("blockedNotice")}
            </p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
