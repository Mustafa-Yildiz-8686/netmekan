import { describe, expect, it } from "vitest";
import { sm2 } from "./sm2.js";

describe("SM-2 scheduling", () => {
  it("follows the reference intervals for perfect grades", () => {
    let state = { ease: 2.5, interval: 1, repetitions: 0 };
    state = sm2(state, 5);
    expect(state).toMatchObject({ interval: 1, repetitions: 1, ease: 2.6 });
    state = sm2(state, 5);
    expect(state).toMatchObject({ interval: 6, repetitions: 2, ease: 2.7 });
    state = sm2(state, 5);
    expect(state.interval).toBe(16);
    expect(state.repetitions).toBe(3);
    expect(state.ease).toBeCloseTo(2.8, 2);
  });

  it("resets a failed card and lowers ease for grade 3", () => {
    const failed = sm2({ ease: 2.5, interval: 16, repetitions: 3 }, 2);
    expect(failed).toMatchObject({ interval: 1, repetitions: 0, ease: 2.5 });
    const hard = sm2({ ease: 2.5, interval: 6, repetitions: 2 }, 3);
    expect(hard.ease).toBeCloseTo(2.36, 2);
  });

  it("never drops ease below 1.3", () => {
    let state = { ease: 1.3, interval: 1, repetitions: 1 };
    state = sm2(state, 0);
    expect(state.ease).toBe(1.3);
  });
});
