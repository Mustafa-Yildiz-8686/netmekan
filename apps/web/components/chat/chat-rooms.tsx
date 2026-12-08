"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { ChatListResponse } from "@netmekan/contracts";
import { useRouter } from "@/i18n/navigation";
import { apiGet, apiPost } from "@/lib/auth-client";

export function ChatRooms() {
  const t = useTranslations("Chat");
  const router = useRouter();
  const [rooms, setRooms] = useState<ChatListResponse["items"]>([]);

  useEffect(() => {
    apiGet<ChatListResponse>("/chat/rooms").then((result) => {
      if (result.ok) setRooms(result.data.items);
    });
  }, []);

  async function join(id: string) {
    const result = await apiPost(`/chat/rooms/${id}/join`, {}, true);
    if (result.ok) router.push(`/chat?c=${id}`);
    else router.push("/login");
  }

  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="text-2xl font-black tracking-tight">{t("rooms")}</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">{t("roomsDescription")}</p>
      <ul className="mt-4 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {rooms.map((room) => (
          <li key={room.id} className="flex items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{room.title}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {room.topic ?? room.category ?? room.slug} · {room.members.length}
              </p>
            </div>
            <Button size="sm" onClick={() => join(room.id)}>
              {t("join")}
            </Button>
          </li>
        ))}
        {rooms.length === 0 ? (
          <li className="p-4 text-sm text-[var(--text-muted)]">{t("roomsDescription")}</li>
        ) : null}
      </ul>
    </div>
  );
}
