import { describe, expect, it } from "vitest";
import { applyMatchMove, initialMatchState } from "./match.js";

describe("xox", () => {
  it("detects a winner and rejects moves after the end", () => {
    let state = initialMatchState("xox");
    for (const move of [0, 3, 1, 4, 2]) {
      const result = applyMatchMove("xox", state, state.turn, move);
      expect(result.error).toBeUndefined();
      state = result.state;
    }
    expect(state.winner).toBe(1);
    const after = applyMatchMove("xox", state, 2, 8);
    expect(after.error).toBe("match.finished");
  });

  it("rejects a move out of turn and a taken cell", () => {
    const state = initialMatchState("xox");
    expect(applyMatchMove("xox", state, 2, 4).error).toBe("match.not_your_turn");
    const first = applyMatchMove("xox", state, 1, 4).state;
    expect(applyMatchMove("xox", first, 2, 4).error).toBe("match.cell_taken");
  });
});

describe("connect four", () => {
  it("drops pieces to the lowest free row and detects four in a column", () => {
    let state = initialMatchState("connect4");
    for (let turn = 0; turn < 7; turn += 1) {
      const player = state.turn;
      const column = player === 1 ? 0 : 1;
      state = applyMatchMove("connect4", state, player, column).state;
    }
    // Player 1 has four in column 0 after four turns.
    expect(state.winner).toBe(1);
    expect(state.cells[35]).toBe(1);
    expect(state.cells[28]).toBe(1);
  });

  it("rejects a full column", () => {
    let state = initialMatchState("connect4");
    for (let index = 0; index < 6; index += 1) {
      state = applyMatchMove("connect4", state, state.turn, 0).state;
    }
    const full = applyMatchMove("connect4", state, state.turn, 0);
    expect(full.error).toBe("match.column_full");
  });
});
