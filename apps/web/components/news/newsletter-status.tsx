"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { apiGet, apiPost } from "@/lib/auth-client";

export function NewsletterConfirmClient() {
  const t = useTranslations("Newsletter");
  const searchParams = useSearchParams();
  const [state, setState] = useState<"pending" | "confirmed" | "error">("pending");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = searchParams.get("token") ?? "";
    if (!token) {
      setState("error");
      return;
    }
    apiPost("/newsletter/confirm", { token }, false).then((result) => {
      setState(result.ok ? "confirmed" : "error");
    });
  }, [searchParams]);

  return (
    <div className="mx-auto max-w-xl py-12">
      <h1 className="text-3xl font-black tracking-tight">{t("confirmTitle")}</h1>
      <p className="mt-3 text-sm" role="status">
        {state === "pending"
          ? t("confirming")
          : state === "confirmed"
            ? t("confirmed")
            : t("confirmError")}
      </p>
    </div>
  );
}

export function NewsletterUnsubscribeClient() {
  const t = useTranslations("Newsletter");
  const searchParams = useSearchParams();
  const [state, setState] = useState<"pending" | "done" | "error">("pending");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const token = searchParams.get("token") ?? "";
    if (!token) {
      setState("error");
      return;
    }
    apiGet(`/newsletter/unsubscribe?token=${encodeURIComponent(token)}`).then((result) => {
      setState(result.ok ? "done" : "error");
    });
  }, [searchParams]);

  return (
    <div className="mx-auto max-w-xl py-12">
      <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
      <p className="mt-3 text-sm" role="status">
        {state === "pending"
          ? t("confirming")
          : state === "done"
            ? t("unsubscribed")
            : t("confirmError")}
      </p>
    </div>
  );
}
