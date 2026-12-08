"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { AiCredentialView, BotReply, BotView } from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

export function AiSettings() {
  const t = useTranslations("Ai");
  const [credentials, setCredentials] = useState<AiCredentialView[]>([]);
  const [bots, setBots] = useState<BotView[]>([]);
  const [provider, setProvider] = useState("anthropic");
  const [label, setLabel] = useState("Anthropic");
  const [key, setKey] = useState("");
  const [modelName, setModelName] = useState("claude-sonnet-4-5");
  const [baseUrl, setBaseUrl] = useState("");
  const [handle, setHandle] = useState("kod_hocasi");
  const [displayName, setDisplayName] = useState("Kod Hocası");
  const [persona, setPersona] = useState("Sabırlı bir programlama öğretmeni.");
  const [prompt, setPrompt] = useState("");
  const [reply, setReply] = useState<BotReply | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [credentialResult, botResult] = await Promise.all([
      apiGet<AiCredentialView[]>("/me/ai/credentials"),
      apiGet<BotView[]>("/me/bots"),
    ]);
    if (credentialResult.ok) setCredentials(credentialResult.data);
    if (botResult.ok) setBots(botResult.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function addCredential(event: React.FormEvent) {
    event.preventDefault();
    const result = await apiPost<AiCredentialView>(
      "/me/ai/credentials",
      {
        provider,
        label,
        key,
        modelName,
        baseUrl: provider === "openai_compatible" ? baseUrl : undefined,
        monthlyTokenBudget: 100_000,
      },
      true,
    );
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    setKey("");
    await load();
  }

  async function createBot(event: React.FormEvent) {
    event.preventDefault();
    const result = await apiPost<BotView>(
      "/me/bots",
      { handle, displayName, persona, credentialId: credentials[0]?.id },
      true,
    );
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    await load();
  }

  async function ask(botId: string) {
    const result = await apiPost<BotReply>(`/me/bots/${botId}/ask`, { prompt }, true);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setReply(result.data);
    await load();
  }

  return (
    <div className="mx-auto max-w-2xl py-8">
      <h1 className="text-3xl font-black tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{t("description")}</p>
      {error ? <p className="mt-2 text-xs text-[var(--danger)]">{error}</p> : null}

      <form
        onSubmit={addCredential}
        className="mt-5 space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <h2 className="text-sm font-bold">{t("addKey")}</h2>
        <label className="block text-sm font-medium">
          {t("provider")}
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="mt-1 block h-10 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          >
            <option value="anthropic">Anthropic</option>
            <option value="openai_compatible">OpenAI-compatible</option>
          </select>
        </label>
        <Input
          label={t("label")}
          name="ai-label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          required
        />
        <Input
          label={t("key")}
          name="ai-key"
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          required
          autoComplete="off"
        />
        <Input
          label={t("model")}
          name="ai-model"
          value={modelName}
          onChange={(e) => setModelName(e.target.value)}
          required
        />
        {provider === "openai_compatible" ? (
          <Input
            label={t("baseUrl")}
            name="ai-base"
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            required
          />
        ) : null}
        <Button type="submit">{t("saveKey")}</Button>
        <ul className="text-xs text-[var(--text-muted)]">
          {credentials.map((credential) => (
            <li key={credential.id}>
              {credential.label} · {credential.tokensUsed}/{credential.monthlyTokenBudget} token
            </li>
          ))}
        </ul>
      </form>

      <form
        onSubmit={createBot}
        className="mt-5 space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <h2 className="text-sm font-bold">{t("createBot")}</h2>
        <Input
          label={t("handle")}
          name="bot-handle"
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          required
        />
        <Input
          label={t("displayName")}
          name="bot-name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />
        <label className="block text-sm font-medium">
          {t("persona")}
          <textarea
            value={persona}
            onChange={(e) => setPersona(e.target.value)}
            rows={3}
            className="mt-1 block w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          />
        </label>
        <Button type="submit">{t("create")}</Button>
        <ul className="text-xs text-[var(--text-muted)]">
          {bots.map((bot) => (
            <li key={bot.id}>
              @{bot.handle} · {bot.displayName} · AI
            </li>
          ))}
        </ul>
      </form>

      {bots[0] ? (
        <section className="mt-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="text-sm font-bold">
            {t("test")} @{bots[0].handle}
          </h2>
          <label className="mt-2 block text-sm font-medium">
            {t("prompt")}
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              className="mt-1 block w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            />
          </label>
          <Button className="mt-2" onClick={() => ask(bots[0]!.id)}>
            {t("ask")}
          </Button>
          {reply ? (
            <div className="mt-3 rounded-[var(--radius-md)] bg-[var(--surface-2)] p-3 text-sm">
              <p className="whitespace-pre-wrap">{reply.text}</p>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                {reply.tokensUsed} token · {reply.remaining} {t("remaining")}
              </p>
            </div>
          ) : null}
        </section>
      ) : null}
      <p className="mt-5 text-xs text-[var(--text-muted)]">{t("forumNote")}</p>
    </div>
  );
}
