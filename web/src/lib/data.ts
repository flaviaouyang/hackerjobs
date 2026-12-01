import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { HiringPost, Index, Kind, Post } from './types';

// Build-time access to the files `hackerjobs export` writes. Builds run from web/ (see
// scripts/deploy.sh); without exported data, as in CI, every loader returns nothing.
const DATA_DIR = join(process.cwd(), 'public', 'data');

async function readJson<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(join(DATA_DIR, name), 'utf8')) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/** The exported index, or null when the data has not been exported. */
export function loadIndex(): Promise<Index | null> {
  return readJson<Index>('index.json');
}

/** One month's posts of a kind; empty when the file is missing. */
export async function loadMonth(kind: Kind, month: string): Promise<Post[]> {
  return (await readJson<Post[]>(`${kind}-${month}.json`)) ?? [];
}

/** Months in the index, newest first. */
export function monthsOf(index: Index | null): string[] {
  return index ? Object.keys(index.months).sort().reverse() : [];
}

/** Every month's hiring posts, newest month first. */
export async function loadHiringMonths(index: Index | null): Promise<{ month: string; posts: HiringPost[] }[]> {
  const months = monthsOf(index);
  const posts = await Promise.all(months.map((month) => loadMonth('hiring', month)));
  return months.map((month, at) => ({ month, posts: posts[at] as HiringPost[] }));
}
