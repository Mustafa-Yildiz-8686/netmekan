"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type {
  AdminUserDetail,
  AdminUserListResponse,
  AdminUserSummary,
  SanctionType,
} from "@netmekan/contracts";
import { apiGet, apiPatch, apiPost } from "@/lib/auth-client";

export function AdminUsers() {
  const t = useTranslations("Admin");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<AdminUserSummary[]>([]);
  const [selected, setSelected] = useState<AdminUserDetail | null>(null);
  const [roleKey, setRoleKey] = useState<"member" | "moderator" | "admin" | "owner">("member");
  const [sanctionType, setSanctionType] = useState<SanctionType>("warning");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async (q = "") => {
    const result = await apiGet<AdminUserListResponse>(
      `/admin/users?limit=20${q ? `&q=${encodeURIComponent(q)}` : ""}`,
    );
    if (result.ok) setItems(result.data.items);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function open(user: AdminUserSummary) {
    setMessage(null);
    const result = await apiGet<AdminUserDetail>(`/admin/users/${user.id}`);
    if (result.ok) {
      setSelected(result.data);
      setRoleKey(result.data.role as typeof roleKey);
    } else {
      setMessage(result.error.message);
    }
  }

  async function saveRole() {
    if (!selected) return;
    const result = await apiPatch<AdminUserDetail>(`/admin/users/${selected.id}`, { roleKey });
    if (result.ok) setSelected(result.data);
    else setMessage(result.error.message);
  }

  async function verifyEmail() {
    if (!selected) return;
    const result = await apiPatch<AdminUserDetail>(`/admin/users/${selected.id}`, {
      verifyEmail: true,
    });
    if (result.ok) setSelected(result.data);
  }

  async function applySanction() {
    if (!selected || reason.trim().length < 3) return;
    const result = await apiPost(
      "/moderation/sanctions",
      { userId: selected.id, type: sanctionType, reason, points: 0 },
      true,
    );
    if (!result.ok) {
      setMessage(result.error.message);
      return;
    }
    setReason("");
    await open(selected);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black tracking-tight">{t("usersTitle")}</h1>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void load(query);
        }}
        className="flex flex-wrap items-end gap-2"
      >
        <div className="min-w-56 flex-1">
          <Input
            label={t("searchPlaceholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary">
          {t("searchPlaceholder")}
        </Button>
      </form>

      {message ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {message}
        </p>
      ) : null}

      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {items.map((user) => (
          <li key={user.id}>
            <button
              type="button"
              onClick={() => void open(user)}
              className="flex w-full flex-wrap items-center gap-3 p-3 text-left text-sm hover:bg-[var(--surface-2)]"
            >
              <span className="font-semibold">{user.displayName}</span>
              <span className="text-[var(--text-muted)]">@{user.username}</span>
              <span className="text-xs text-[var(--text-muted)]">{user.email}</span>
              <span className="ml-auto rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs">
                {user.role} · TL{user.trustLevel}
              </span>
            </button>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="p-4 text-sm text-[var(--text-muted)]">{t("noUsers")}</li>
        ) : null}
      </ul>

      {selected ? (
        <section className="space-y-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold">{selected.displayName}</h2>
            <span className="text-sm text-[var(--text-muted)]">@{selected.username}</span>
            <span className="text-sm">{selected.email}</span>
            <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs">
              {selected.status} · {selected.reputation} rep
            </span>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <label className="text-sm">
              <span className="mb-1 block font-medium">{t("role")}</span>
              <select
                value={roleKey}
                onChange={(event) => setRoleKey(event.target.value as typeof roleKey)}
                className="h-10 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
              >
                <option value="member">member</option>
                <option value="moderator">moderator</option>
                <option value="admin">admin</option>
                <option value="owner">owner</option>
              </select>
            </label>
            <Button variant="secondary" onClick={saveRole}>
              {t("saveRole")}
            </Button>
            <Button variant="secondary" onClick={verifyEmail}>
              {t("verify")}
            </Button>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{t("sanction")}</h3>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-sm">
                <span className="mb-1 block font-medium">{t("action")}</span>
                <select
                  value={sanctionType}
                  onChange={(event) => setSanctionType(event.target.value as SanctionType)}
                  className="h-10 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
                >
                  {(["note", "warning", "mute", "suspension", "ban"] as const).map((value) => (
                    <option key={value} value={value}>
                      {t(value)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="min-w-52 flex-1">
                <Input
                  label={t("reason")}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </div>
              <Button variant="danger" onClick={applySanction}>
                {t("apply")}
              </Button>
            </div>
          </div>

          {selected.sanctions.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {selected.sanctions.map((sanction) => (
                <li
                  key={sanction.id}
                  className="rounded-[var(--radius-md)] bg-[var(--surface-2)] p-2"
                >
                  <strong>{sanction.type}</strong> · {sanction.reason}
                  {sanction.revokedAt ? " · revoked" : ""}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
