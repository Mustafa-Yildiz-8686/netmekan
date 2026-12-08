export type Direction = "up" | "down" | "left" | "right";
export type Board = number[][];

export interface MergeState {
  board: Board;
  score: number;
  over: boolean;
}

export interface MergeReplay {
  state: MergeState;
  validMoves: number;
  invalidMoveAt: number | null;
}

/** Small, fast, seedable PRNG. Same seed + same calls = same board. */
export function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromString(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function dailySeed(date = new Date()): string {
  return `daily:${date.toISOString().slice(0, 10)}`;
}

function emptyBoard(): Board {
  return Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => 0));
}

function clone(board: Board): Board {
  return board.map((row) => [...row]);
}

function spawn(board: Board, random: () => number): void {
  const empty: Array<[number, number]> = [];
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      if (board[row]?.[column] === 0) empty.push([row, column]);
    }
  }
  if (empty.length === 0) return;
  const [row, column] = empty[Math.floor(random() * empty.length)]!;
  board[row]![column] = random() < 0.9 ? 2 : 4;
}

function slideLine(line: number[]): { line: number[]; gained: number; changed: boolean } {
  const compact = line.filter((value) => value !== 0);
  const result: number[] = [];
  let gained = 0;
  for (let index = 0; index < compact.length; index += 1) {
    const current = compact[index]!;
    if (current === compact[index + 1]) {
      const merged = current * 2;
      result.push(merged);
      gained += merged;
      index += 1;
    } else {
      result.push(current);
    }
  }
  while (result.length < 4) result.push(0);
  return {
    line: result,
    gained,
    changed: result.some((value, index) => value !== line[index]),
  };
}

function transform(board: Board, direction: Direction): Board {
  if (direction === "left") return clone(board);
  if (direction === "right") return board.map((row) => [...row].reverse());
  if (direction === "up") {
    return Array.from({ length: 4 }, (_, column) =>
      Array.from({ length: 4 }, (_, row) => board[row]![column]!),
    );
  }
  return Array.from({ length: 4 }, (_, column) =>
    Array.from({ length: 4 }, (_, row) => board[3 - row]![column]!),
  );
}

function untransform(board: Board, direction: Direction): Board {
  if (direction === "left") return board;
  if (direction === "right") return board.map((row) => [...row].reverse());
  if (direction === "up") {
    return Array.from({ length: 4 }, (_, row) =>
      Array.from({ length: 4 }, (_, column) => board[column]![row]!),
    );
  }
  return Array.from({ length: 4 }, (_, row) =>
    Array.from({ length: 4 }, (_, column) => board[3 - column]![row]!),
  );
}

export function hasMoves(board: Board): boolean {
  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      const value = board[row]![column]!;
      if (value === 0) return true;
      if (column < 3 && value === board[row]![column + 1]) return true;
      if (row < 3 && value === board[row + 1]![column]) return true;
    }
  }
  return false;
}

/**
 * One deterministic game instance. The client and the server both build it
 * from the session seed; the server replays the client's move log to verify the
 * claimed score. All randomness comes from this instance's PRNG, so no extra
 * state needs to be transmitted.
 */
export class MergeGame {
  board: Board;
  score = 0;
  over = false;
  private readonly random: () => number;

  constructor(seed: string | number) {
    this.random = mulberry32(typeof seed === "number" ? seed : seedFromString(seed));
    this.board = emptyBoard();
    spawn(this.board, this.random);
    spawn(this.board, this.random);
  }

  move(direction: Direction): { moved: boolean; gained: number } {
    if (this.over) return { moved: false, gained: 0 };
    const working = transform(this.board, direction);
    let gained = 0;
    let changed = false;
    const next = working.map((row) => {
      const result = slideLine(row);
      gained += result.gained;
      changed = changed || result.changed;
      return result.line;
    });
    if (!changed) return { moved: false, gained: 0 };
    this.board = untransform(next, direction);
    spawn(this.board, this.random);
    this.score += gained;
    this.over = !hasMoves(this.board);
    return { moved: true, gained };
  }

  snapshot(): MergeState {
    return { board: clone(this.board), score: this.score, over: this.over };
  }
}

export function newGame(seed: string | number): MergeState {
  return new MergeGame(seed).snapshot();
}

/**
 * Replay a client's move log from the server-owned seed. Any invalid direction
 * or a move that changes nothing rejects the whole log.
 */
export function replayMerge(seed: string, moves: string[]): MergeReplay {
  const game = new MergeGame(seed);
  let validMoves = 0;
  for (let index = 0; index < moves.length; index += 1) {
    const direction = moves[index] as Direction;
    if (!["up", "down", "left", "right"].includes(direction)) {
      return { state: game.snapshot(), validMoves, invalidMoveAt: index };
    }
    if (!game.move(direction).moved) {
      return { state: game.snapshot(), validMoves, invalidMoveAt: index };
    }
    validMoves += 1;
  }
  return { state: game.snapshot(), validMoves, invalidMoveAt: null };
}

export function isValidBoard(board: unknown): board is Board {
  return (
    Array.isArray(board) &&
    board.length === 4 &&
    board.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 4 &&
        row.every((value) => typeof value === "number" && Number.isFinite(value)),
    )
  );
}
