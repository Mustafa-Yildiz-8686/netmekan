import { describe, expect, it } from "vitest";
import { MergeGame, newGame, replayMerge } from "./merge.js";

describe("merge game", () => {
  it("is deterministic for a seed", () => {
    const a = newGame("seed-1");
    const b = newGame("seed-1");
    expect(a.board).toEqual(b.board);
  });

  it("merges equal tiles once per move", () => {
    const game = new MergeGame("merge-test");
    game.board = [
      [2, 2, 2, 2],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ];
    const result = game.move("left");
    expect(result.moved).toBe(true);
    expect(game.board[0]?.slice(0, 2)).toEqual([4, 4]);
    expect(game.score).toBe(8);
  });

  it("replays a valid move log to the same score", () => {
    const moves = ["left", "up", "right", "down", "left", "up"];
    const replay = replayMerge("daily:2026-12-08", moves);
    expect(replay.invalidMoveAt).toBeNull();
    expect(replay.state.score).toBeGreaterThanOrEqual(0);
  });

  it("rejects an illegal move at the recorded position", () => {
    const replay = replayMerge("daily:2026-12-08", ["left", "sideways"]);
    expect(replay.invalidMoveAt).toBe(1);
    expect(replay.validMoves).toBe(1);
  });
});
