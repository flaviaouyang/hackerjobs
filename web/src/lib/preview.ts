import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { applyFilters, DEFAULT_FILTERS, isBrief } from './filters';
import { PAGE_SIZE } from './pages';
import type { Index, Kind, Post } from './types';

/** The latest month's first results page, rendered into the HTML at build time. */
export interface Preview {
  index: Index;
  month: string;
  /** The first page of posts under the default filters. */
  posts: Post[];
  /** Posts under the default filters, across all pages. */
  total: number;
  /** Brief posts among them. */
  brief: number;
}

// Builds run from web/ (see scripts/deploy.sh), where `hackerjobs export` writes its files.
const DATA_DIR = join(process.cwd(), 'public', 'data');

async function readJson<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(join(DATA_DIR, name), 'utf8')) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/**
 * Read the exported data and pick the first page a visitor sees with no filters.
 *
 * @returns The preview, or undefined when the data has not been exported (as in CI)
 */
export async function loadPreview(kind: Kind): Promise<Preview | undefined> {
  const index = await readJson<Index>('index.json');
  const month = index && Object.keys(index.months).sort().at(-1);
  const posts = month ? await readJson<Post[]>(`${kind}-${month}.json`) : null;
  if (!index || !month || !posts) return undefined;
  const results = applyFilters(posts, kind, DEFAULT_FILTERS, index.rates, null);
  return {
    index,
    month,
    posts: results.slice(0, PAGE_SIZE),
    total: results.length,
    brief: results.filter(isBrief).length,
  };
}
