export interface Sm2State {
  ease: number;
  interval: number;
  repetitions: number;
}

export interface Sm2Result extends Sm2State {
  dueInDays: number;
}

/**
 * SuperMemo 2 scheduling. Grades 0–2 are failures (reset repetitions and
 * interval), 3–5 are successes. Ease is floored at 1.3.
 */
export function sm2(previous: Sm2State, grade: number): Sm2Result {
  const quality = Math.max(0, Math.min(5, Math.round(grade)));
  let { ease, interval, repetitions } = previous;
  if (quality < 3) {
    repetitions = 0;
    interval = 1;
  } else {
    repetitions += 1;
    if (repetitions === 1) interval = 1;
    else if (repetitions === 2) interval = 6;
    else interval = Math.round(interval * ease);
    ease = Math.max(1.3, ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  }
  return { ease, interval, repetitions, dueInDays: interval };
}
