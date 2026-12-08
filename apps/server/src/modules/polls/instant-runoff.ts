export interface IrvRound {
  counts: Record<string, number>;
  eliminated: string | null;
}

export interface IrvResult {
  winner: string | null;
  rounds: IrvRound[];
}

/**
 * Instant-runoff voting. Ballots are candidate ids in preference order.
 * Candidates with zero first preferences are eliminated first. Ties for last
 * place are broken by candidate id so the result is deterministic.
 */
export function instantRunoff(candidates: string[], ballots: string[][]): IrvResult {
  const order = new Map(candidates.map((id, index) => [id, index]));
  const active = new Set(candidates);
  const rounds: IrvRound[] = [];
  while (active.size > 0) {
    const counts: Record<string, number> = {};
    for (const id of active) counts[id] = 0;
    for (const ballot of ballots) {
      const choice = ballot.find((id) => active.has(id));
      if (choice) counts[choice] = (counts[choice] ?? 0) + 1;
    }
    const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
    const ranked = [...active].sort((a, b) => {
      const diff = (counts[b] ?? 0) - (counts[a] ?? 0);
      return diff !== 0 ? diff : (order.get(a) ?? 0) - (order.get(b) ?? 0);
    });
    const leader = ranked[0]!;
    if ((counts[leader] ?? 0) > total / 2) {
      rounds.push({ counts, eliminated: null });
      return { winner: leader, rounds };
    }
    if (active.size === 1) {
      rounds.push({ counts, eliminated: null });
      return { winner: leader, rounds };
    }
    const loser = [...active].sort((a, b) => {
      const diff = (counts[a] ?? 0) - (counts[b] ?? 0);
      return diff !== 0 ? diff : (order.get(b) ?? 0) - (order.get(a) ?? 0);
    })[0]!;
    const eliminatedCount = counts[loser] ?? 0;
    rounds.push({ counts, eliminated: loser });
    // If eliminating this candidate cannot change anything (all tied at zero),
    // stop instead of looping forever.
    if (eliminatedCount === 0 && total === 0) {
      return { winner: leader, rounds };
    }
    active.delete(loser);
  }
  return { winner: null, rounds };
}
