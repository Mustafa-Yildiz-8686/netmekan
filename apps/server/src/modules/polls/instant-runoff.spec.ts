import { describe, expect, it } from "vitest";
import { instantRunoff } from "./instant-runoff.js";

describe("instant-runoff voting", () => {
  it("elects an outright majority in the first round", () => {
    const result = instantRunoff(["a", "b", "c"], [["a"], ["a"], ["b"]]);
    expect(result.winner).toBe("a");
    expect(result.rounds).toHaveLength(1);
    expect(result.rounds[0]?.counts).toEqual({ a: 2, b: 1, c: 0 });
  });

  it("transfers votes when the last candidate is eliminated", () => {
    // a: 3 first, b: 2, c: 2 → c eliminated, both c ballots go to b → b wins.
    const ballots = [["a"], ["a"], ["a"], ["b"], ["b"], ["c", "b"], ["c", "b"]];
    const result = instantRunoff(["a", "b", "c"], ballots);
    expect(result.rounds[0]).toMatchObject({ counts: { a: 3, b: 2, c: 2 }, eliminated: "c" });
    expect(result.winner).toBe("b");
  });

  it("declares a majority before eliminating zero-vote candidates", () => {
    const result = instantRunoff(["a", "b", "c"], [["b"], ["b"], ["a"]]);
    expect(result.rounds).toHaveLength(1);
    expect(result.winner).toBe("b");
  });

  it("handles a single candidate and empty ballots", () => {
    expect(instantRunoff(["a"], []).winner).toBe("a");
    expect(instantRunoff([], []).winner).toBeNull();
  });
});
