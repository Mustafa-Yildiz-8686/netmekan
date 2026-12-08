"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { EventList, EventSummary, GroupList, GroupSummary } from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

export function EventsIndex() {
  const t = useTranslations("Events");
  const locale = useLocale();
  const [items, setItems] = useState<EventSummary[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [kind, setKind] = useState("online");
  const [city, setCity] = useState("");
  const [onlineUrl, setOnlineUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<EventList>("/events");
    if (result.ok) setItems(result.data.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const result = await apiPost<EventSummary>(
      "/events",
      {
        title,
        description,
        kind,
        startsAt: new Date(startsAt).toISOString(),
        timezone: "Europe/Istanbul",
        city: city || undefined,
        onlineUrl: onlineUrl || undefined,
      },
      true,
    );
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    setTitle("");
    setDescription("");
    setOpen(false);
    await load();
  }

  async function rsvp(publicId: string, status: "going" | "maybe" | "not_going") {
    const result = await apiPost(`/events/${publicId}/rsvp`, { status }, true);
    if (result.ok) await load();
    else setError(result.error.status === 401 ? t("login") : result.error.message);
  }

  const formatter = new Intl.DateTimeFormat(locale === "tr" ? "tr-TR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="mx-auto max-w-3xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
        <Button size="sm" className="mt-3" onClick={() => setOpen((value) => !value)}>
          {t("newEvent")}
        </Button>
      </header>

      {open ? (
        <form
          onSubmit={create}
          className="mt-4 space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <Input
            label={t("titleLabel")}
            name="event-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <label className="block text-sm font-medium">
            {t("descriptionLabel")}
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              required
              className="mt-1 block w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
          </label>
          <Input
            label={t("dateLabel")}
            name="event-date"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            required
          />
          <label className="block text-sm font-medium">
            {t("kindLabel")}
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            >
              <option value="online">{t("kind_online")}</option>
              <option value="in_person">{t("kind_in_person")}</option>
              <option value="hybrid">{t("kind_hybrid")}</option>
            </select>
          </label>
          <Input
            label={t("cityLabel")}
            name="event-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <Input
            label={t("urlLabel")}
            name="event-url"
            type="url"
            value={onlineUrl}
            onChange={(e) => setOnlineUrl(e.target.value)}
          />
          {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
          <Button type="submit">{t("create")}</Button>
        </form>
      ) : null}

      <ul className="mt-6 space-y-3">
        {items.map((event) => (
          <li
            key={event.id}
            className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5">
                {t(`kind_${event.kind}`)}
              </span>
              <time dateTime={event.startsAt}>{formatter.format(new Date(event.startsAt))}</time>
              {event.city ? <span>· {event.city}</span> : null}
              <span>
                · {event.goingCount} {t("going")}
              </span>
            </div>
            <h2 className="mt-1 text-lg font-semibold">{event.title}</h2>
            <p className="text-xs text-[var(--text-muted)]">@{event.organizer.username}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={event.myStatus === "going" ? "primary" : "secondary"}
                onClick={() => rsvp(event.publicId, "going")}
              >
                {t("goingBtn")}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => rsvp(event.publicId, "maybe")}>
                {t("maybe")}
              </Button>
              <a
                href={`/api/v1/events/${event.publicId}/ics`}
                className="rounded-[var(--radius-md)] border border-[var(--border)] px-3 py-2 text-xs hover:bg-[var(--surface-2)]"
              >
                {t("ics")}
              </a>
            </div>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="text-sm text-[var(--text-muted)]">{t("empty")}</li>
        ) : null}
      </ul>
    </div>
  );
}

export function GroupsIndex() {
  const t = useTranslations("Groups");
  const [items, setItems] = useState<GroupSummary[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await apiGet<GroupList>("/groups");
    if (result.ok) setItems(result.data.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const result = await apiPost<GroupSummary>(
      "/groups",
      {
        name,
        slug,
        description,
        visibility,
        joinPolicy: visibility === "public" ? "open" : "request",
      },
      true,
    );
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    setOpen(false);
    await load();
  }

  async function join(group: GroupSummary) {
    const result = await apiPost(`/groups/${group.slug}/join`, {}, true);
    if (result.ok) await load();
    else setError(result.error.status === 401 ? t("login") : result.error.message);
  }

  return (
    <div className="mx-auto max-w-3xl py-8">
      <header className="border-b border-[var(--border)] pb-5">
        <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
        <Button size="sm" className="mt-3" onClick={() => setOpen((value) => !value)}>
          {t("newGroup")}
        </Button>
      </header>
      {open ? (
        <form
          onSubmit={create}
          className="mt-4 space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <Input
            label={t("name")}
            name="group-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label={t("slug")}
            name="group-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            required
            hint="ornek-grup"
          />
          <label className="block text-sm font-medium">
            {t("descriptionLabel")}
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              required
              className="mt-1 block w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-sm font-medium">
            {t("visibility")}
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            >
              <option value="public">{t("vis_public")}</option>
              <option value="private">{t("vis_private")}</option>
              <option value="secret">{t("vis_secret")}</option>
            </select>
          </label>
          {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
          <Button type="submit">{t("create")}</Button>
        </form>
      ) : null}
      <ul className="mt-6 space-y-3">
        {items.map((group) => (
          <li
            key={group.id}
            className="flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{group.name}</h2>
              <p className="text-xs text-[var(--text-muted)]">
                {group.category ?? group.visibility} · {group.memberCount} {t("members")}
                {group.role ? ` · ${t("role")}: ${group.role}` : ""}
              </p>
              <p className="mt-1 line-clamp-2 text-sm text-[var(--text-muted)]">
                {group.description}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={group.isMember}
              onClick={() => join(group)}
            >
              {group.isMember
                ? t("member")
                : group.joinPolicy === "open"
                  ? t("join")
                  : t("request")}
            </Button>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="text-sm text-[var(--text-muted)]">{t("empty")}</li>
        ) : null}
      </ul>
      {error ? <p className="mt-3 text-xs text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}
