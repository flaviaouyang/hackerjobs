import { convert } from './money';
import type { HiringPost, Index, Pay, Rates, Remote, SeekingPost } from './types';

/** Groups (months, kinds of work, seniority levels) with fewer posts or roles than this are left out. */
export const MIN_GROUP = 30;
/** Pay medians pool this many full months, since one month has too few roles with yearly pay. */
export const PAY_MONTHS = 3;
export const TOP_TECH = 10;
export const ARRANGEMENTS: Remote[] = ['remote', 'hybrid', 'onsite'];
const NOT_STATED = 'Not stated';

export interface MonthCount {
  month: string;
  hiring: number;
  seeking: number;
}

export interface WorkShare {
  month: string;
  /** Jobs that say how they are worked. */
  total: number;
  counts: Record<Remote, number>;
}

export interface PayGroup {
  label: string;
  /** The group's value in the data, for board links; null for "Not stated". */
  value: string | null;
  median: number;
  roles: number;
}

export interface TechShare {
  name: string;
  posts: number;
  /** Percent of the month's posts. */
  share: number;
  /** Percent of the previous month's posts; null without one. */
  previous: number | null;
}

/** How many posts say yes, say no or don't say. */
export interface Tally {
  yes: number;
  no: number;
  unknown: number;
}

export interface Stats {
  /** The latest month whose threads have closed. */
  month: string;
  /** Counts for the month still taking posts, if any. */
  open: MonthCount | null;
  /** Full months, oldest first. */
  months: MonthCount[];
  companies: number;
  jobs: number;
  candidates: number;
  /** Full months with at least MIN_GROUP jobs that say how they are worked, oldest first. */
  work: WorkShare[];
  pay: { months: string[]; roles: number; byCategory: PayGroup[]; byLevel: PayGroup[] };
  tech: TechShare[];
  visa: Tally;
  equity: Tally;
  candidatesRemote: number;
  candidateTech: TechShare[];
}

/** Hiring and seeking posts for the months the stats need. */
export interface StatsInput {
  index: Index;
  /** Hiring posts by month, for every month in the index. */
  hiring: Record<string, HiringPost[]>;
  /** Seeking posts of the latest full month. */
  seeking: SeekingPost[];
}

/**
 * The latest month whose threads have closed: the newest month before the export's own month.
 *
 * @param index The exported index
 * @returns The month as YYYY-MM, or null when there is none
 */
export function latestFullMonth(index: Index): string | null {
  const exported = index.generated_at.slice(0, 7);
  return Object.keys(index.months).sort().filter((month) => month < exported).at(-1) ?? null;
}

/** The middle value; the mean of the two middle values for an even count. */
export function median(values: number[]): number {
  if (!values.length) throw new Error('median of no values');
  const sorted = [...values].sort((left, right) => left - right);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * The midpoint of a yearly pay range in US dollars.
 *
 * @param pay Pay as parsed; ranges must say their period and currency
 * @param rates Exchange rates from the index
 * @returns Dollars a year, or null when the pay is not a yearly range in a known currency
 */
export function yearlyMidpointUsd(pay: Pay | null, rates: Rates): number | null {
  if (!pay || pay.period !== 'year' || !pay.currency) return null;
  const ends = [pay.min, pay.max].filter((value) => value > 0);
  if (!ends.length) return null;
  return convert(ends.reduce((sum, value) => sum + value, 0) / ends.length, pay.currency, 'USD', rates);
}

/**
 * Each role's yearly pay midpoint in dollars. A post's overall pay counts only when the post has
 * one role, since a range shared by several roles says nothing about each.
 */
function rolePays(post: HiringPost, rates: Rates): { category: string; level: string | null; usd: number }[] {
  const { roles, pay } = post.fields;
  return roles.flatMap((role) => {
    const usd = yearlyMidpointUsd(role.pay ?? (roles.length === 1 ? pay : null), rates);
    return usd === null ? [] : [{ category: role.category, level: role.seniority, usd }];
  });
}

function groups(values: Map<string | null, number[]>): PayGroup[] {
  return [...values]
    .filter(([, list]) => list.length >= MIN_GROUP)
    .map(([value, list]) => ({ label: labelOf(value), value, median: Math.round(median(list)), roles: list.length }))
    .sort((left, right) => right.roles - left.roles);
}

function labelOf(value: string | null): string {
  return value ? value[0].toUpperCase() + value.slice(1) : NOT_STATED;
}

function push<K>(map: Map<K, number[]>, key: K, value: number): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/**
 * Median yearly pay by kind of work and by seniority over several months. A company that reposts
 * counts once, with its newest post.
 *
 * @param months Hiring posts per month, newest month first
 * @param rates Exchange rates from the index
 * @returns Roles with yearly pay, and the groups with at least MIN_GROUP of them, largest first
 */
export function payStats(months: HiringPost[][], rates: Rates): Omit<Stats['pay'], 'months'> {
  const seen = new Set<string>();
  const byCategory = new Map<string | null, number[]>();
  const byLevel = new Map<string | null, number[]>();
  let roles = 0;
  for (const posts of months) {
    for (const post of posts) {
      if (post.key) {
        if (seen.has(post.key)) continue;
        seen.add(post.key);
      }
      for (const { category, level, usd } of rolePays(post, rates)) {
        push(byCategory, category, usd);
        push(byLevel, level, usd);
        roles += 1;
      }
    }
  }
  return { roles, byCategory: groups(byCategory), byLevel: groups(byLevel) };
}

function techCounts(posts: { fields: { technologies: string[] } }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const post of posts) for (const tech of new Set(post.fields.technologies)) counts.set(tech, (counts.get(tech) ?? 0) + 1);
  return counts;
}

const percent = (count: number, total: number) => (total ? (100 * count) / total : 0);

/**
 * The most-named technologies in a month's posts, with their share the month before.
 *
 * @param posts The month's posts
 * @param previous The previous month's posts, if any
 * @returns Up to TOP_TECH technologies, most-named first
 */
export function topTech(posts: { fields: { technologies: string[] } }[], previous: typeof posts | null): TechShare[] {
  const before = previous && techCounts(previous);
  return [...techCounts(posts)]
    .sort(([leftName, left], [rightName, right]) => right - left || leftName.localeCompare(rightName))
    .slice(0, TOP_TECH)
    .map(([name, count]) => ({
      name,
      posts: count,
      share: percent(count, posts.length),
      previous: before && previous ? percent(before.get(name) ?? 0, previous.length) : null,
    }));
}

function tally(values: (boolean | null)[]): Tally {
  return {
    yes: values.filter((value) => value === true).length,
    no: values.filter((value) => value === false).length,
    unknown: values.filter((value) => value === null).length,
  };
}

function workShare(month: string, posts: HiringPost[]): WorkShare {
  const counts = { remote: 0, hybrid: 0, onsite: 0 };
  for (const post of posts) if (post.fields.remote) counts[post.fields.remote] += 1;
  return { month, total: counts.remote + counts.hybrid + counts.onsite, counts };
}

/**
 * Every figure on the stats page.
 *
 * @param input The index, every month's hiring posts and the latest full month's seeking posts
 * @returns The figures, or null when no month has closed yet
 */
export function computeStats({ index, hiring, seeking }: StatsInput): Stats | null {
  const month = latestFullMonth(index);
  if (!month) return null;
  const all = Object.keys(index.months).sort();
  const full = all.filter((candidate) => candidate <= month);
  const count = (key: string): MonthCount => ({ month: key, hiring: index.months[key].hiring ?? 0, seeking: index.months[key].seeking ?? 0 });
  const jobs = hiring[month] ?? [];
  const previousMonth = full.at(-2);
  const payMonths = full.slice(-PAY_MONTHS).reverse();
  const openMonth = all.find((candidate) => candidate > month);
  return {
    month,
    open: openMonth ? count(openMonth) : null,
    months: full.map(count),
    companies: new Set(jobs.map((post) => post.key ?? `post:${post.id}`)).size,
    jobs: jobs.length,
    candidates: seeking.length,
    work: full.map((key) => workShare(key, hiring[key] ?? [])).filter((share) => share.total >= MIN_GROUP),
    pay: { months: payMonths, ...payStats(payMonths.map((key) => hiring[key] ?? []), index.rates) },
    tech: topTech(jobs, previousMonth ? (hiring[previousMonth] ?? []) : null),
    visa: tally(jobs.map((post) => post.fields.visa_sponsorship)),
    equity: tally(jobs.map((post) => post.fields.equity)),
    candidatesRemote: seeking.filter((post) => post.fields.arrangements.includes('remote')).length,
    candidateTech: topTech(seeking, null),
  };
}
