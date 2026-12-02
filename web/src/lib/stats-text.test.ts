import { describe, expect, test } from 'bun:test';
import type { Stats } from './stats';
import { biggestMove, change, findings, monthRange, postsRange, usd } from './stats-text';

const tech = (name: string, share: number, previous: number | null) => ({ name, posts: 1, share, previous });
const STATS: Stats = {
  month: '2026-11',
  open: { month: '2026-12', hiring: 74, seeking: 236 },
  months: [
    { month: '2026-09', hiring: 240, seeking: 503 },
    { month: '2026-10', hiring: 240, seeking: 643 },
    { month: '2026-11', hiring: 221, seeking: 633 },
  ],
  companies: 212,
  jobs: 221,
  candidates: 633,
  work: [
    { month: '2026-10', total: 228, counts: { remote: 132, hybrid: 39, onsite: 57 } },
    { month: '2026-11', total: 212, counts: { remote: 121, hybrid: 33, onsite: 58 } },
  ],
  pay: { months: ['2026-11', '2026-10', '2026-09'], roles: 400, byCategory: [{ label: 'Engineering', value: 'Engineering', median: 187_500, roles: 300 }], byLevel: [] },
  tech: [tech('Python', 23.5, 24.2), tech('PostgreSQL', 11.8, 18.3), tech('AWS', 12.7, 10.8)],
  visa: { yes: 12, no: 11, unknown: 198 },
  equity: { yes: 64, no: 3, unknown: 154 },
  candidatesRemote: 624,
  candidateTech: [tech('Python', 65.9, null)],
};

test('money and changes', () => {
  expect(usd(187_500)).toBe('$187,500');
  expect(change(tech('Go', 6.8, 6.7))).toBe('+0.1');
  expect(change(tech('Go', 11.8, 18.3))).toBe('−6.5');
  expect(change(tech('Go', 5, 5))).toBe('0.0');
  expect(change(tech('Go', 5, null))).toBeNull();
});

test('monthRange names the year once within a year', () => {
  expect(monthRange(['2026-11', '2026-09'])).toBe('September to November 2026');
  expect(monthRange(['2026-12', '2027-01'])).toBe('December 2026 to January 2027');
  expect(monthRange(['2026-11'])).toBe('November 2026');
});

test('biggestMove ignores moves under a point', () => {
  expect(biggestMove(STATS.tech)?.name).toBe('PostgreSQL');
  expect(biggestMove([tech('Go', 6.8, 6.7)])).toBeNull();
});

describe('findings', () => {
  test('one sentence per section from the figures', () => {
    expect(findings(STATS).map(({ lead, rest }) => lead + rest)).toEqual([
      '212 companies posted 221 job ads in November 2026, and 633 people posted that they want to be hired.',
      '57% of jobs were fully remote; every month since October 2026 was between 57% and 58%.',
      'Engineering roles advertised a median of $187,500 a year, over 300 roles with yearly pay from September to November 2026.',
      'Python was the most-asked technology, in 24% of job posts. PostgreSQL fell the most, from 18% to 12%.',
      '29% of jobs mention equity; 5% say they sponsor visas.',
      '99% of candidates are open to remote work, and 66% list Python.',
    ]);
  });

  test('skips sections without data', () => {
    const empty = { ...STATS, work: [], pay: { ...STATS.pay, byCategory: [] }, tech: [], candidateTech: [] };
    expect(findings(empty).map((finding) => finding.section)).toEqual(['posts', 'perks']);
  });
});

test('postsRange names the lowest and highest months', () => {
  expect(postsRange(STATS)).toBe('Job posts ranged from 221 (Nov) to 240 (Sep) a month, candidate posts from 503 (Sep) to 643 (Oct).');
});
