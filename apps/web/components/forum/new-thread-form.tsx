"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Input, Textarea } from "@netmekan/ui";
import {
  CreateThreadRequestSchema,
  type CreateThreadResponse,
  type ForumIndexResponse,
} from "@netmekan/contracts";
import { apiGet, apiPost } from "@/lib/auth-client";

export function NewThreadForm() {
  const t = useTranslations("Forum");
  const tAuth = useTranslations("Auth");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [categories, setCategories] = useState<ForumIndexResponse["categories"]>([]);
  const [boardSlug, setBoardSlug] = useState(searchParams.get("board") ?? "tanisma");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [withPoll, setWithPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [isMultiple, setIsMultiple] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    apiGet<ForumIndexResponse>(`/forum/categories?locale=${locale}`).then((result) => {
      if (result.ok) setCategories(result.data.categories);
    });
  }, [locale]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsed = CreateThreadRequestSchema.safeParse({
      boardSlug,
      title,
      bodyMd: body,
      tags: tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean)
        .slice(0, 5),
      poll: withPoll
        ? {
            question: pollQuestion,
            options: pollOptions.map((option) => option.trim()).filter(Boolean),
            isMultiple,
            isAnonymous: false,
          }
        : null,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? tAuth("genericError"));
      return;
    }

    setPending(true);
    const result = await apiPost<CreateThreadResponse>("/forum/threads", parsed.data, true);
    setPending(false);
    if (!result.ok) {
      setError(result.error.message || tAuth("genericError"));
      return;
    }
    router.push(`/forum/t/${result.data.publicId}${result.data.held ? "?held=1" : ""}`);
  }

  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="text-2xl font-black tracking-tight">{t("newThread")}</h1>
      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-[var(--radius-md)] bg-[var(--danger)]/10 p-3 text-sm text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}

      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="board" className="block text-sm font-medium">
            {t("boardLabel")}
          </label>
          <select
            id="board"
            value={boardSlug}
            onChange={(event) => setBoardSlug(event.target.value)}
            className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
          >
            {categories.map((category) => (
              <optgroup key={category.id} label={category.name}>
                {category.boards
                  .filter((board) => board.type !== "announcement")
                  .map((board) => (
                    <option key={board.id} value={board.slug}>
                      {board.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>

        <Input
          label={t("titleLabel")}
          name="title"
          required
          minLength={10}
          maxLength={150}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Textarea
          label={t("bodyLabel")}
          name="body"
          rows={12}
          required
          value={body}
          onChange={(event) => setBody(event.target.value)}
          hint="Markdown: **kalın**, *italik*, `kod`, [bağlantı](https://…), @mention"
        />
        <Input
          label={t("tags")}
          name="tags"
          placeholder={t("tagPlaceholder")}
          value={tags}
          onChange={(event) => setTags(event.target.value)}
        />

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={withPoll}
            onChange={(event) => setWithPoll(event.target.checked)}
            className="size-4 accent-[var(--primary)]"
          />
          {t("poll")}
        </label>

        {withPoll ? (
          <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-2)] p-4">
            <Input
              label={t("pollQuestion")}
              name="pollQuestion"
              value={pollQuestion}
              onChange={(event) => setPollQuestion(event.target.value)}
            />
            {pollOptions.map((option, index) => (
              <Input
                key={index}
                label={`${t("pollOptions")} ${index + 1}`}
                value={option}
                onChange={(event) =>
                  setPollOptions((current) =>
                    current.map((value, position) =>
                      position === index ? event.target.value : value,
                    ),
                  )
                }
              />
            ))}
            {pollOptions.length < 10 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPollOptions((current) => [...current, ""])}
              >
                {t("addOption")}
              </Button>
            ) : null}
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isMultiple}
                onChange={(event) => setIsMultiple(event.target.checked)}
                className="size-4 accent-[var(--primary)]"
              />
              {t("multiple")}
            </label>
          </div>
        ) : null}

        {preview ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {t("preview")}
            </p>
            <div className="prose-netmekan" dangerouslySetInnerHTML={{ __html: preview }} />
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? t("creating") : t("createThread")}
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              const result = await apiPost<{ html: string }>(
                "/forum/preview",
                { bodyMd: body },
                true,
              );
              if (result.ok) setPreview(result.data.html);
            }}
            disabled={!body.trim()}
          >
            {t("preview")}
          </Button>
        </div>
      </form>
    </div>
  );
}
