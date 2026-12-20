/** Lifetime statistics for daily puzzles, kept as plain data so they can live in localStorage. */

export interface Stats {
  /** Daily puzzles solved. */
  readonly solved: number;
  /** Consecutive days solved, as of `lastDay`. */
  readonly streak: number;
  readonly bestStreak: number;
  /** Puzzle number of the most recent daily solve, 0 if none. */
  readonly lastDay: number;
  /** Solves by steps over par: [par, +1, +2, +3 or more]. */
  readonly overPar: readonly [number, number, number, number];
  /** Solves that used no hints. */
  readonly withoutHints: number;
}

export const EMPTY_STATS: Stats = {
  solved: 0,
  streak: 0,
  bestStreak: 0,
  lastDay: 0,
  overPar: [0, 0, 0, 0],
  withoutHints: 0,
};

export interface SolveResult {
  /** Puzzle number of the day solved. */
  readonly day: number;
  readonly steps: number;
  readonly par: number;
  readonly hints: number;
}

/** Adds a daily solve. A day already counted (or older than the last one) changes nothing. */
export function recordSolve(stats: Stats, result: SolveResult): Stats {
  if (result.day <= stats.lastDay) return stats;
  const streak = result.day === stats.lastDay + 1 && stats.lastDay > 0 ? stats.streak + 1 : 1;
  const overPar = [...stats.overPar] as [number, number, number, number];
  overPar[Math.min(3, Math.max(0, result.steps - result.par))]! += 1;
  return {
    solved: stats.solved + 1,
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    lastDay: result.day,
    overPar,
    withoutHints: stats.withoutHints + (result.hints === 0 ? 1 : 0),
  };
}

/** The streak to show today: it survives until a whole day passes without a solve. */
export function currentStreak(stats: Stats, today: number): number {
  return stats.lastDay >= today - 1 ? stats.streak : 0;
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

/** Reads saved statistics, falling back to empty ones if the text is missing or damaged. */
export function parseStats(saved: string | null): Stats {
  if (!saved) return EMPTY_STATS;
  try {
    const data = JSON.parse(saved) as Record<string, unknown>;
    const { solved, streak, bestStreak, lastDay, overPar, withoutHints } = data;
    if (
      isCount(solved) &&
      isCount(streak) &&
      isCount(bestStreak) &&
      isCount(lastDay) &&
      isCount(withoutHints) &&
      Array.isArray(overPar) &&
      overPar.length === 4 &&
      overPar.every(isCount)
    ) {
      return { solved, streak, bestStreak, lastDay, withoutHints, overPar: overPar as [number, number, number, number] };
    }
  } catch {
    // Fall through to empty statistics.
  }
  return EMPTY_STATS;
}
