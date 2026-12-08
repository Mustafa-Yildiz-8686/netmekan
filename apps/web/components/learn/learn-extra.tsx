"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@netmekan/ui";
import type { Deck, DueCard, UniversityList } from "@netmekan/contracts";
import { apiGet, apiPost, apiPut } from "@/lib/auth-client";

export function FlashcardsView() {
  const t = useTranslations("Learn");
  const [due, setDue] = useState<DueCard[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [dueResult, deckResult] = await Promise.all([
      apiGet<DueCard[]>("/learn/reviews/due"),
      apiGet<Deck[]>("/learn/decks"),
    ]);
    if (dueResult.ok) setDue(dueResult.data);
    if (deckResult.ok) setDecks(deckResult.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function review(grade: number) {
    const card = due[index];
    if (!card) return;
    const result = await apiPost(`/learn/cards/${card.id}/review`, { grade }, true);
    if (!result.ok) {
      setError(result.error.message);
      return;
    }
    setRevealed(false);
    setIndex((current) => current + 1);
  }

  async function createDeck(event: React.FormEvent) {
    event.preventDefault();
    const result = await apiPost<Deck>("/learn/decks", { title, isPublic: false }, true);
    if (!result.ok) {
      setError(result.error.status === 401 ? t("login") : result.error.message);
      return;
    }
    setTitle("");
    await load();
  }

  const card = due[index];

  return (
    <div className="mx-auto max-w-2xl py-8">
      <h1 className="text-3xl font-black tracking-tight">{t("flashcards")}</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">{t("flashcardsDescription")}</p>
      {card ? (
        <section className="mt-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5">
          <p className="text-xs text-[var(--text-muted)]">
            {card.deckTitle} · {index + 1}/{due.length}
          </p>
          <p className="mt-3 text-lg font-semibold">{card.front}</p>
          {revealed ? <p className="mt-3 text-sm">{card.back}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            {revealed ? (
              [0, 2, 3, 4, 5].map((grade) => (
                <Button key={grade} size="sm" variant="secondary" onClick={() => review(grade)}>
                  {t("grade")} {grade}
                </Button>
              ))
            ) : (
              <Button size="sm" onClick={() => setRevealed(true)}>
                {t("showAnswer")}
              </Button>
            )}
          </div>
        </section>
      ) : (
        <p className="mt-5 text-sm text-[var(--text-muted)]">{t("noDue")}</p>
      )}

      <form onSubmit={createDeck} className="mt-6 flex items-end gap-2">
        <div className="flex-1">
          <Input
            label={t("newDeck")}
            name="deck-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
          />
        </div>
        <Button type="submit">{t("create")}</Button>
      </form>
      <ul className="mt-3 space-y-1 text-sm text-[var(--text-muted)]">
        {decks.map((deck) => (
          <li key={deck.id}>
            {deck.title} · {deck.cardCount} {t("cards")} · {deck.dueCount} {t("due")}
          </li>
        ))}
      </ul>
      {error ? <p className="mt-3 text-xs text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}

export function StudentHub() {
  const t = useTranslations("Learn");
  const [universities, setUniversities] = useState<UniversityList["items"]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      apiGet<UniversityList>(`/student/universities?q=${encodeURIComponent(query)}`).then(
        (result) => {
          if (result.ok) setUniversities(result.data.items);
        },
      );
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  async function join(id: string) {
    const result = await apiPut("/me/education", { universityId: id, isPublic: true }, true);
    setMessage(result.ok ? t("educationSaved") : result.error.message);
  }

  return (
    <div className="mx-auto max-w-3xl py-8">
      <h1 className="text-3xl font-black tracking-tight">{t("studentHub")}</h1>
      <p className="mt-1 text-sm text-[var(--text-muted)]">{t("studentDescription")}</p>
      <div className="mt-4">
        <Input
          label={t("searchUniversity")}
          name="uni-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {message ? <p className="mt-3 text-sm text-[var(--primary)]">{message}</p> : null}
      <ul className="mt-4 divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)]">
        {universities.map((university) => (
          <li key={university.id} className="flex items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{university.name}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {university.city} · {university.memberCount}/{university.threshold} ·{" "}
                {university.boardVisible ? t("boardOpen") : t("boardLocked")}
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => join(university.id)}>
              {t("iStudyHere")}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
