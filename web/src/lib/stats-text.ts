import { monthLabel } from './format';
import type { Stats, TechShare } from './stats';

/** A finding: the linked lead, then the rest of the sentence. */
export interface Finding {
  /** Id of the section the lead links to. */
  section: string;
  lead: string;
  rest: string;
}

/** "$187,500". */
export const usd = (value: number) => `$${Math.round(value).toLocaleString('en-US')}`;
/** "57%". */
export const percent = (value: number) => `${Math.round(value)}%`;
/** "23.5%". */
export const percentFine = (value: number) => `${value.toFixed(1)}%`;
const share = (count: number, total: number) => (total ? (100 * count) / total : 0);

/** "+1.9" or "−6.5" points; null without a previous month. */
export function change(tech: TechShare): string | null {
  if (tech.previous === null) return null;
  const points = tech.share - tech.previous;
  const size = Math.abs(points).toFixed(1);
  return size === '0.0' ? '0.0' : `${points > 0 ? '+' : '−'}${size}`;
}

/** "September to November 2026", or one month's label. */
export function monthRange(months: string[]): string {
  const sorted = [...months].sort();
  const first = sorted[0];
  const last = sorted.at(-1) as string;
  if (first === last) return monthLabel(first);
  const start = first.slice(0, 4) === last.slice(0, 4) ? monthLabel(first).split(' ')[0] : monthLabel(first);
  return `${start} to ${monthLabel(last)}`;
}

function extremes<T>(items: T[], value: (item: T) => number): [T, T] {
  return items.reduce<[T, T]>(
    ([low, high], item) => [value(item) < value(low) ? item : low, value(item) > value(high) ? item : high],
    [items[0], items[0]],
  );
}

/** The technology whose share moved most since last month, when it moved at least a point. */
export function biggestMove(tech: TechShare[]): TechShare | null {
  const moved = tech.filter((item) => item.previous !== null && Math.abs(item.share - item.previous) >= 1);
  if (!moved.length) return null;
  return moved.reduce((best, item) =>
    Math.abs(item.share - (item.previous ?? 0)) > Math.abs(best.share - (best.previous ?? 0)) ? item : best,
  );
}

/** The share of fully remote jobs in the stats month, and the range over every month shown. */
export function remoteRange(stats: Stats): { now: number; low: number; high: number; from: string } | null {
  const now = stats.work.find((month) => month.month === stats.month);
  if (!now) return null;
  const shares = stats.work.map((month) => share(month.counts.remote, month.total));
  return { now: share(now.counts.remote, now.total), low: Math.min(...shares), high: Math.max(...shares), from: stats.work[0].month };
}

/**
 * One sentence per section for the top of the page, built only from figures the page shows.
 *
 * @param stats The page's figures
 * @returns Findings in section order; a section without enough data has none
 */
export function findings(stats: Stats): Finding[] {
  const label = monthLabel(stats.month);
  const result: Finding[] = [
    {
      section: 'posts',
      lead: `${stats.companies} companies posted ${stats.jobs} job ads in ${label}`,
      rest: `, and ${stats.candidates} people posted that they want to be hired.`,
    },
  ];
  const remote = remoteRange(stats);
  if (remote) {
    result.push({
      section: 'remote',
      lead: `${percent(remote.now)} of jobs were fully remote`,
      rest: `; every month since ${monthLabel(remote.from)} was between ${percent(remote.low)} and ${percent(remote.high)}.`,
    });
  }
  const [top] = stats.pay.byCategory;
  if (top) {
    result.push({
      section: 'pay',
      lead: `${top.label} roles advertised a median of ${usd(top.median)} a year`,
      rest: `, over ${top.roles} roles with yearly pay from ${monthRange(stats.pay.months)}.`,
    });
  }
  const [first] = stats.tech;
  if (first) {
    const move = biggestMove(stats.tech);
    const moved = move
      ? ` ${move.name} ${move.share > (move.previous ?? 0) ? 'rose' : 'fell'} the most, from ${percent(move.previous ?? 0)} to ${percent(move.share)}.`
      : '';
    result.push({ section: 'tech', lead: `${first.name} was the most-asked technology`, rest: `, in ${percent(first.share)} of job posts.${moved}` });
  }
  if (stats.jobs) {
    result.push({
      section: 'perks',
      lead: `${percent(share(stats.equity.yes, stats.jobs))} of jobs mention equity`,
      rest: `; ${percent(share(stats.visa.yes, stats.jobs))} say they sponsor visas.`,
    });
  }
  const [candidateTop] = stats.candidateTech;
  if (stats.candidates && candidateTop) {
    result.push({
      section: 'candidates',
      lead: `${percent(share(stats.candidatesRemote, stats.candidates))} of candidates are open to remote work`,
      rest: `, and ${percent(candidateTop.share)} list ${candidateTop.name}.`,
    });
  }
  return result;
}

/** How job and candidate posts ranged over the full months, for the posts-per-month section. */
export function postsRange(stats: Stats): string {
  const [lowJobs, highJobs] = extremes(stats.months, (month) => month.hiring);
  const [lowPeople, highPeople] = extremes(stats.months, (month) => month.seeking);
  const at = (month: string) => monthLabel(month, 'short');
  return (
    `Job posts ranged from ${lowJobs.hiring} (${at(lowJobs.month)}) to ${highJobs.hiring} (${at(highJobs.month)}) a month, ` +
    `candidate posts from ${lowPeople.seeking} (${at(lowPeople.month)}) to ${highPeople.seeking} (${at(highPeople.month)}).`
  );
}
