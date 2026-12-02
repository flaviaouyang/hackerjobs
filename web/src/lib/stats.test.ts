import { describe, expect, test } from 'bun:test';
import { computeStats, latestFullMonth, MIN_GROUP, median, payStats, topTech, yearlyMidpointUsd } from './stats';
import { candidate, job } from './testing';
import type { HiringPost, Index, Pay, Role } from './types';

const RATES = { date: '2026-12-01', cad_per_unit: { USD: 1.4, EUR: 1.54, CAD: 1 } };
const index = (months: string[], generated = '2026-12-02T03:00:00+00:00'): Index => ({
  generated_at: generated,
  months: Object.fromEntries(months.map((month, at) => [month, { hiring: 100 + at, seeking: 200 + at }])),
  rates: RATES,
});
const yearly = (min: number, max = min, currency = 'USD'): Pay => ({ min, max, currency, period: 'year' });
const role = (extra: Partial<Role> = {}): Role => ({
  title: 'Engineer', pay: null, locations: [], apply_url: null, apply_email: null, seniority: null, category: 'Engineering', ...extra,
});
const many = (count: number, make: (at: number) => HiringPost) => Array.from({ length: count }, (_, at) => make(at));

describe('latestFullMonth', () => {
  test('is the newest month before the export month', () => {
    expect(latestFullMonth(index(['2026-10', '2026-11', '2026-12']))).toBe('2026-11');
  });
  test('is null when only the export month exists', () => {
    expect(latestFullMonth(index(['2026-12']))).toBeNull();
  });
});

test('median of odd and even counts', () => {
  expect(median([3, 1, 2])).toBe(2);
  expect(median([4, 1, 3, 2])).toBe(2.5);
  expect(() => median([])).toThrow();
});

describe('yearlyMidpointUsd', () => {
  test('converts the midpoint of a yearly range', () => {
    expect(yearlyMidpointUsd(yearly(100_000, 140_000, 'EUR'), RATES)).toBeCloseTo((120_000 * 1.54) / 1.4);
  });
  test('uses the one end given', () => {
    expect(yearlyMidpointUsd(yearly(0, 150_000), RATES)).toBe(150_000);
  });
  test('skips other periods, unknown currencies and missing ones', () => {
    expect(yearlyMidpointUsd({ min: 50, max: 60, currency: 'USD', period: 'hour' }, RATES)).toBeNull();
    expect(yearlyMidpointUsd(yearly(100, 100, 'XYZ'), RATES)).toBeNull();
    expect(yearlyMidpointUsd({ min: 100, max: 100, currency: null, period: 'year' }, RATES)).toBeNull();
    expect(yearlyMidpointUsd({ min: 100, max: 100, currency: 'USD', period: null }, RATES)).toBeNull();
  });
});

describe('payStats', () => {
  test('groups roles with yearly pay and leaves out small groups', () => {
    const engineers = many(MIN_GROUP, (at) => job(at, { roles: [role({ pay: yearly(100_000 + at * 1_000), seniority: 'senior' })] }));
    const designers = many(MIN_GROUP - 1, (at) => job(100 + at, { roles: [role({ category: 'Design', pay: yearly(90_000) })] }));
    const stats = payStats([[...engineers, ...designers]], RATES);
    expect(stats.roles).toBe(2 * MIN_GROUP - 1);
    expect(stats.byCategory).toEqual([{ label: 'Engineering', value: 'Engineering', median: 114_500, roles: MIN_GROUP }]);
    expect(stats.byLevel.map((group) => group.label)).toEqual(['Senior']);
  });

  test("uses a post's pay only for a post with one role", () => {
    const shared = job(1, { pay: yearly(150_000), roles: [role(), role({ title: 'Designer' })] });
    const single = job(2, { pay: yearly(150_000), roles: [role()] });
    expect(payStats([[shared]], RATES).roles).toBe(0);
    expect(payStats([[single]], RATES).roles).toBe(1);
  });

  test('counts a company that reposts once, with its newest post', () => {
    const newest = many(MIN_GROUP, (at) => job(at, { roles: [role({ pay: yearly(200_000) })] }, { key: `name:c${at}` }));
    const older = many(MIN_GROUP, (at) => job(100 + at, { roles: [role({ pay: yearly(100_000) })] }, { key: `name:c${at}` }));
    const stats = payStats([newest, older], RATES);
    expect(stats.roles).toBe(MIN_GROUP);
    expect(stats.byCategory[0].median).toBe(200_000);
  });

  test('labels roles without a seniority as not stated', () => {
    const posts = many(MIN_GROUP, (at) => job(at, { roles: [role({ pay: yearly(100_000) })] }));
    expect(payStats([posts], RATES).byLevel).toEqual([{ label: 'Not stated', value: null, median: 100_000, roles: MIN_GROUP }]);
  });
});

test('topTech counts each post once and compares with the month before', () => {
  const now = [job(1, { technologies: ['Rust', 'Go', 'Rust'] }), job(2, { technologies: ['Go'] })];
  const before = [job(3, { technologies: ['Go'] }), job(4, { technologies: [] }), job(5, { technologies: [] }), job(6, { technologies: [] })];
  expect(topTech(now, before)).toEqual([
    { name: 'Go', posts: 2, share: 100, previous: 25 },
    { name: 'Rust', posts: 1, share: 50, previous: 0 },
  ]);
  expect(topTech(now, null)[0].previous).toBeNull();
});

describe('computeStats', () => {
  const jobs = (month: string, remote: 'remote' | 'onsite', count: number) =>
    many(count, (at) => job(Number(month.replace('-', '')) * 1000 + at, { remote, visa_sponsorship: at === 0 ? true : null, equity: at < 2 }));
  const input = {
    index: index(['2026-10', '2026-11', '2026-12']),
    hiring: { '2026-10': jobs('2026-10', 'onsite', 10), '2026-11': jobs('2026-11', 'remote', MIN_GROUP), '2026-12': [] },
    seeking: [candidate(1, { arrangements: ['remote', 'onsite'] }), candidate(2, { arrangements: ['onsite'] })],
  };

  test('reports the latest full month and the month still open', () => {
    const stats = computeStats(input);
    expect(stats?.month).toBe('2026-11');
    expect(stats?.open).toEqual({ month: '2026-12', hiring: 102, seeking: 202 });
    expect(stats?.months.map((month) => month.month)).toEqual(['2026-10', '2026-11']);
    expect(stats?.jobs).toBe(MIN_GROUP);
    expect(stats?.companies).toBe(MIN_GROUP);
  });

  test('leaves out months with too few jobs that say how they are worked', () => {
    expect(computeStats(input)?.work).toEqual([{ month: '2026-11', total: MIN_GROUP, counts: { remote: MIN_GROUP, hybrid: 0, onsite: 0 } }]);
  });

  test('tallies visa, equity and remote candidates', () => {
    const stats = computeStats(input);
    expect(stats?.visa).toEqual({ yes: 1, no: 0, unknown: MIN_GROUP - 1 });
    expect(stats?.equity).toEqual({ yes: 2, no: MIN_GROUP - 2, unknown: 0 });
    expect(stats?.candidatesRemote).toBe(1);
  });

  test('pools pay over the last three full months, newest first', () => {
    expect(computeStats(input)?.pay.months).toEqual(['2026-11', '2026-10']);
  });

  test('is null before any month has closed', () => {
    expect(computeStats({ ...input, index: index(['2026-12']) })).toBeNull();
  });
});
