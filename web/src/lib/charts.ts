/** A column from a bottom baseline, square there, with a 4px rounded top. */
export function columnPath(x: number, bottom: number, width: number, height: number, radius = 4): string {
  const r = Math.min(radius, height, width / 2);
  return `M${x},${bottom}v-${height - r}a${r},${r} 0 0 1 ${r},-${r}h${width - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${height - r}z`;
}

/**
 * Round an axis maximum up to a whole number of steps.
 *
 * @param value The largest value plotted
 * @param step Distance between gridlines
 * @returns The smallest multiple of step at or above value, and at least one step
 */
export function niceMax(value: number, step: number): number {
  return Math.max(step, Math.ceil(value / step) * step);
}

/** Gridline values from 0 to max in steps. */
export function ticks(max: number, step: number): number[] {
  return Array.from({ length: Math.floor(max / step) + 1 }, (_, at) => at * step);
}

/** Tooltip rows as the data-tip attribute: [value, name, series class or ""] per row. */
export function tipData(rows: [string, string, string?][]): string {
  return JSON.stringify(rows.map(([value, name, series]) => [value, name, series ?? '']));
}
