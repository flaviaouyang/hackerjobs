import { loadIndex, loadMonth, monthsOf } from './data';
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

/**
 * Read the exported data and pick the first page a visitor sees with no filters.
 *
 * @returns The preview, or undefined when the data has not been exported (as in CI)
 */
export async function loadPreview(kind: Kind): Promise<Preview | undefined> {
  const index = await loadIndex();
  const [month] = monthsOf(index);
  const posts = month ? await loadMonth(kind, month) : [];
  if (!index || !month || !posts.length) return undefined;
  const results = applyFilters(posts, kind, DEFAULT_FILTERS, index.rates, null);
  return {
    index,
    month,
    posts: results.slice(0, PAGE_SIZE),
    total: results.length,
    brief: results.filter(isBrief).length,
  };
}
