export type MatchGame = "xox" | "connect4";
export type Cell = 0 | 1 | 2;

export interface MatchState {
  cells: Cell[];
  turn: 1 | 2;
  winner: 1 | 2 | null;
  draw: boolean;
  lastMove: number | null;
}

const XOX_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function xoxWinner(cells: Cell[]): 1 | 2 | null {
  for (const line of XOX_LINES) {
    const [a, b, c] = line as [number, number, number];
    if (cells[a] !== 0 && cells[a] === cells[b] && cells[b] === cells[c]) {
      return cells[a] as 1 | 2;
    }
  }
  return null;
}

function connect4Winner(cells: Cell[]): 1 | 2 | null {
  const at = (column: number, row: number) => cells[row * 7 + column] ?? 0;
  const directions: Array<[number, number]> = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ];
  for (let row = 0; row < 6; row += 1) {
    for (let column = 0; column < 7; column += 1) {
      const value = at(column, row);
      if (value === 0) continue;
      for (const [dx, dy] of directions) {
        let count = 1;
        for (let step = 1; step < 4; step += 1) {
          if (at(column + dx * step, row + dy * step) !== value) break;
          count += 1;
        }
        if (count === 4) return value as 1 | 2;
      }
    }
  }
  return null;
}

export function initialMatchState(game: MatchGame): MatchState {
  return {
    cells: Array.from({ length: game === "xox" ? 9 : 42 }, () => 0 as Cell),
    turn: 1,
    winner: null,
    draw: false,
    lastMove: null,
  };
}

export function applyMatchMove(
  game: MatchGame,
  state: MatchState,
  player: 1 | 2,
  index: number,
): { state: MatchState; error?: string } {
  if (state.winner || state.draw) return { state, error: "match.finished" };
  if (state.turn !== player) return { state, error: "match.not_your_turn" };
  if (!Number.isInteger(index) || index < 0 || index >= state.cells.length) {
    return { state, error: "match.invalid_cell" };
  }
  const cells = [...state.cells];
  if (game === "xox") {
    if (cells[index] !== 0) return { state, error: "match.cell_taken" };
    cells[index] = player;
  } else {
    if (index > 6) return { state, error: "match.invalid_column" };
    let row = -1;
    for (let candidate = 5; candidate >= 0; candidate -= 1) {
      if (cells[candidate * 7 + index] === 0) {
        row = candidate;
        break;
      }
    }
    if (row === -1) return { state, error: "match.column_full" };
    index = row * 7 + index;
    cells[index] = player;
  }
  const winner = game === "xox" ? xoxWinner(cells) : connect4Winner(cells);
  const draw = !winner && cells.every((cell) => cell !== 0);
  return {
    state: {
      cells,
      turn: player === 1 ? 2 : 1,
      winner,
      draw,
      lastMove: index,
    },
  };
}
