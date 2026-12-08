"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@netmekan/ui";
import type { PushKey } from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

function urlBase64ToUint8Array(value: string): Uint8Array {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

export function PushSettings() {
  const t = useTranslations("Push");
  const [key, setKey] = useState<PushKey | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    apiGet<PushKey>("/me/push/key").then((result) => {
      if (result.ok) setKey(result.data);
    });
  }, []);

  async function enable() {
    if (!key?.publicKey) return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setMessage(t("unsupported"));
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setMessage(t("denied"));
      return;
    }
    const registration = await navigator.serviceWorker.register("/sw.js");
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key.publicKey) as BufferSource,
    });
    const json = subscription.toJSON();
    const result = await apiPost(
      "/me/push/subscriptions",
      { endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth },
      true,
    );
    setMessage(result.ok ? t("enabled") : result.error.message);
  }

  async function test() {
    const result = await apiPost<{ sent: number; enabled: boolean }>("/me/push/test", {}, true);
    setMessage(
      result.ok
        ? result.data.enabled
          ? t("sent", { count: result.data.sent })
          : t("notConfigured")
        : result.error.message,
    );
  }

  return (
    <div className="mx-auto max-w-xl py-10">
      <h1 className="text-2xl font-black tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
      {key && !key.enabled ? (
        <p className="mt-3 rounded-[var(--radius-md)] bg-[var(--surface-2)] p-3 text-xs text-[var(--text-muted)]">
          {t("notConfigured")}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={enable} disabled={!key?.enabled}>
          {t("enable")}
        </Button>
        <Button variant="secondary" onClick={test} disabled={!key?.enabled}>
          {t("test")}
        </Button>
      </div>
      {message ? <p className="mt-3 text-sm text-[var(--primary)]">{message}</p> : null}
    </div>
  );
}
