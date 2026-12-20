/** Result summaries. Nothing here may include a word from the puzzle. */

export interface Result {
  readonly number: number;
  readonly steps: number;
  readonly par: number;
  readonly hints: number;
}

const MAX_MARKS = 12;

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** One line describing how the solve compares with par. */
export function verdict(result: Result): string {
  const over = result.steps - result.par;
  if (over <= 0) return result.hints === 0 ? 'Perfect. Par with no hints.' : 'On par.';
  return `${plural(over, 'step')} over par.`;
}

export function hintSummary(hints: number): string {
  return hints === 0 ? 'No hints' : plural(hints, 'hint');
}

/** Spoiler-free text for the clipboard: numbers and coloured squares only. */
export function shareText(result: Result, url: string): string {
  const atPar = Math.min(result.steps, result.par);
  const extra = result.steps - atPar;
  let marks = '🟦'.repeat(atPar) + '🟧'.repeat(extra);
  if (result.steps > MAX_MARKS) marks = `${'🟦'.repeat(atPar)}${'🟧'.repeat(MAX_MARKS - atPar)}…`;
  const star = extra === 0 ? ' ⭐' : '';
  return [
    `Ladder #${result.number}`,
    `${marks} ${plural(result.steps, 'step')} (par ${result.par})${star}`,
    `💡 ${hintSummary(result.hints)}`,
    url,
  ].join('\n');
}
