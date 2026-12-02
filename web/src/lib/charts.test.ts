import { expect, test } from 'bun:test';
import { columnPath, niceMax, ticks, tipData } from './charts';

test('columnPath rounds only the top corners', () => {
  expect(columnPath(10, 100, 24, 50)).toBe('M10,100v-46a4,4 0 0 1 4,-4h16a4,4 0 0 1 4,4v46z');
});

test('columnPath shrinks the radius for short columns', () => {
  expect(columnPath(0, 10, 24, 2)).toBe('M0,10v-0a2,2 0 0 1 2,-2h20a2,2 0 0 1 2,2v0z');
});

test('niceMax and ticks', () => {
  expect(niceMax(643, 200)).toBe(800);
  expect(niceMax(0, 200)).toBe(200);
  expect(ticks(800, 200)).toEqual([0, 200, 400, 600, 800]);
});

test('tipData fills a missing series', () => {
  expect(tipData([['57%', 'remote', 's1'], ['12', 'jobs']])).toBe('[["57%","remote","s1"],["12","jobs",""]]');
});
