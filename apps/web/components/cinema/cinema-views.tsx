"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { CinemaList, CinemaTitleDetail, PartyView } from "@netmekan/contracts";
import { Link, useRouter } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";
import { useRealtime } from "@/components/realtime-provider";

export function CinemaIndex() {
  const t = useTranslations("Cinema");
  const [items, setItems] = useState<CinemaList["items"]>([]);
  useEffect(() => {
    apiGet<CinemaList>("/cinema/titles").then((result) => {
      if (result.ok) setItems(result.data.items);
    });
  }, []);
  return (
    <div className="mx-auto max-w-5xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
      </header>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((title) => (
          <article
            key={title.id}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <p className="text-xs text-[var(--text-muted)]">
              {title.year} · {title.genres.join(", ")}
            </p>
            <h2 className="mt-1 text-lg font-bold">
              <Link href={`/cinema/${title.slug}`} className="hover:text-[var(--primary)]">
                {title.title}
              </Link>
            </h2>
            <p className="mt-1 line-clamp-3 text-sm text-[var(--text-muted)]">{title.overview}</p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              {title.sourceCount} {t("sources")}
            </p>
          </article>
        ))}
        {items.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">{t("empty")}</p>
        ) : null}
      </div>
      <p className="mt-6 text-xs text-[var(--text-muted)]">{t("attribution")}</p>
    </div>
  );
}

export function CinemaTitlePage({ slug }: { slug: string }) {
  const t = useTranslations("Cinema");
  const router = useRouter();
  const [detail, setDetail] = useState<CinemaTitleDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<CinemaTitleDetail>(`/cinema/titles/${slug}`).then((result) => {
      if (result.ok) setDetail(result.data);
    });
  }, [slug]);

  async function createParty(sourceId: string) {
    if (!detail) return;
    const result = await apiPost<PartyView>(
      "/cinema/parties",
      { titleId: detail.title.id, sourceId, isPublic: true },
      true,
    );
    if (result.ok) router.push(`/party/${result.data.publicId}`);
    else setError(result.error.status === 401 ? t("login") : result.error.message);
  }

  if (!detail) return <p className="py-10 text-sm text-[var(--text-muted)]">{t("loading")}</p>;
  return (
    <div className="mx-auto max-w-3xl py-8">
      <Link href="/cinema" className="text-sm text-[var(--link)] hover:underline">
        ← {t("title")}
      </Link>
      <h1 className="mt-3 text-3xl font-black tracking-tight">{detail.title.title}</h1>
      <p className="text-sm text-[var(--text-muted)]">
        {detail.title.originalTitle} · {detail.title.year}
      </p>
      <p className="mt-3 text-sm">{detail.title.overview}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {detail.sources.map((source) => (
          <Button key={source.id} size="sm" onClick={() => createParty(source.id)}>
            {t("startParty")} · {source.provider}
          </Button>
        ))}
      </div>
      {detail.parties.length > 0 ? (
        <div className="mt-5">
          <h2 className="text-sm font-bold">{t("parties")}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {detail.parties.map((party) => (
              <li key={party.publicId}>
                <Link
                  href={`/party/${party.publicId}`}
                  className="text-[var(--link)] hover:underline"
                >
                  @{party.host} · {party.status}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {error ? <p className="mt-3 text-xs text-[var(--danger)]">{error}</p> : null}
      <p className="mt-6 text-xs text-[var(--text-muted)]">{t("attribution")}</p>
    </div>
  );
}

export function PartyPage({ publicId }: { publicId: string }) {
  const t = useTranslations("Cinema");
  const { socket } = useRealtime();
  const [party, setParty] = useState<PartyView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<PartyView>(`/cinema/parties/${publicId}`);
    if (result.ok) setParty(result.data);
    else setError(result.error.message);
  }, [publicId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!socket) return;
    socket.emit("party:join", { publicId });
    const onSync = (next: PartyView) => setParty(next);
    socket.on("party:sync", onSync);
    return () => {
      socket.off("party:sync", onSync);
    };
  }, [socket, publicId]);

  function control(action: "play" | "pause" | "end") {
    socket?.emit("party:control", { publicId, action });
  }

  if (!party)
    return <p className="py-10 text-sm text-[var(--text-muted)]">{error ?? t("loading")}</p>;
  return (
    <div className="mx-auto max-w-4xl py-8">
      <Link
        href={`/cinema/${party.title.slug}`}
        className="text-sm text-[var(--link)] hover:underline"
      >
        ← {party.title.title}
      </Link>
      <h1 className="mt-2 text-2xl font-black tracking-tight">
        {party.title.title} · {t("party")}
      </h1>
      <p className="text-sm text-[var(--text-muted)]">
        {t("host")}: @{party.host.username} · {party.members} {t("participants")}
      </p>
      <div className="mt-3 aspect-video overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)]">
        <iframe
          src={party.source.embedUrl}
          title={party.title.title}
          className="h-full w-full"
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-[var(--surface-2)] px-2 py-1 text-xs">
          {party.state.playing ? "▶" : "⏸"} {party.state.position}s · {party.state.rate}×
        </span>
        {party.isHost ? (
          <>
            <Button size="sm" onClick={() => control("play")}>
              {t("play")}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => control("pause")}>
              {t("pause")}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => control("end")}>
              {t("end")}
            </Button>
          </>
        ) : (
          <span className="text-xs text-[var(--text-muted)]">{t("onlyHost")}</span>
        )}
      </div>
      <p className="mt-3 text-xs text-[var(--text-muted)]">{t("syncNote")}</p>
    </div>
  );
}
