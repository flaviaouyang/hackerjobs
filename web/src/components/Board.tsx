import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { applyFilters, DEFAULT_FILTERS, isBrief, type Filters as FilterState, parseFilters, serializeFilters } from '../lib/filters';
import { monthLabel } from '../lib/format';
import { PAGE_SIZE, pageWindow } from '../lib/pages';
import { BASE } from '../lib/site';
import type { Preview } from '../lib/preview';
import { buildIndex, searchIds } from '../lib/search';
import type { HiringPost, Index, Kind, Post, SeekingPost } from '../lib/types';
import { BriefList } from './BriefList';
import { CandidateCard } from './CandidateCard';
import { Filters } from './Filters';
import { HistoryDialog } from './HistoryDialog';
import { JobCard } from './JobCard';
import { Banner } from './Banner';
import { CloseIcon, GitHubIcon, Out, REPO } from './shared';
import { StarBox } from './StarBox';
import { ThemeSwitch } from './ThemeSwitch';

const COMMON_CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF', 'INR', 'JPY', 'SGD'];
const LABELS: Record<Kind, string> = { hiring: 'Hiring', seeking: 'Seeking' };

const months = new Map<string, Promise<Post[]>>();
// GitHub Pages lets browsers reuse files for 10 minutes, and Safari keeps reusing the data files
// even after a hard reload, so a fresh page could show the previous update's posts. Revalidating
// costs a 304 when nothing changed.
const REVALIDATE: RequestInit = { cache: 'no-cache' };

/** One month of posts, fetched once per page view. */
function loadMonth(kind: Kind, month: string): Promise<Post[]> {
  const key = `${kind}-${month}`;
  if (!months.has(key)) {
    months.set(
      key,
      fetch(`${BASE}data/${key}.json`, REVALIDATE).then((response) => {
        if (!response.ok) throw new Error(`Could not load ${monthLabel(month)} (${response.status})`);
        return response.json() as Promise<Post[]>;
      }),
    );
  }
  return months.get(key) as Promise<Post[]>;
}

function Pagination({ page, count, onPage }: { page: number; count: number; onPage: (page: number) => void }) {
  return (
    <nav class="pages" aria-label="Pages">
      <button type="button" disabled={page === 1} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      {pageWindow(page, count).map((number, index) =>
        number === null ? (
          <span key={`gap-${index}`} class="gap" aria-hidden="true">…</span>
        ) : (
          <button key={number} type="button" aria-current={number === page ? 'page' : undefined}
            aria-label={`Page ${number}`} onClick={() => onPage(number)}>
            {number}
          </button>
        ),
      )}
      <button type="button" disabled={page === count} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </nav>
  );
}

/** Whether the header should step aside: true while scrolling down past it, false on any scroll up. */
function useScrollingDown(header: { current: HTMLElement | null }): boolean {
  const [down, setDown] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setDown(y > last && y > (header.current?.offsetHeight ?? 0));
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [header]);
  return down;
}

/**
 * The whole board for one thread kind: header controls, search, filters and results.
 *
 * A build-time preview (the latest month's first page) is shown until the month's posts load, so
 * the page's HTML already holds jobs for crawlers and a fast first paint. It is shown only while the
 * filters are the defaults it was made with.
 */
export function Board({ kind, preview }: { kind: Kind; preview?: Preview }) {
  const [index, setIndex] = useState<Index | null>(preview?.index ?? null);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [ready, setReady] = useState(false);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resultsTop = useRef<HTMLElement>(null);
  const [history, setHistory] = useState<Post | null>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const hiring = kind === 'hiring';
  const bar = useRef<HTMLElement>(null);
  const hideBar = useScrollingDown(bar);

  useEffect(() => {
    setFilters(parseFilters(window.location.search));
    setReady(true);
    fetch(`${BASE}data/index.json`, REVALIDATE)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('Could not load the board'))))
      .then(setIndex, (failure: Error) => setError(failure.message));
  }, []);

  const available = useMemo(() => (index ? Object.keys(index.months).sort().reverse() : []), [index]);
  const month = filters.month && available.includes(filters.month) ? filters.month : (available[0] ?? null);

  useEffect(() => {
    if (!month) return;
    // A month that arrives after another was picked must not replace it.
    let current = true;
    setPosts(null);
    loadMonth(kind, month).then(
      (loaded) => current && setPosts(loaded),
      (failure: Error) => current && setError(failure.message),
    );
    return () => {
      current = false;
    };
  }, [kind, month]);

  useEffect(() => {
    if (ready) window.history.replaceState(null, '', `${window.location.pathname}${serializeFilters(filters)}`);
  }, [filters, ready]);

  const searchIndex = useMemo(() => (posts ? buildIndex(posts) : null), [posts]);
  const results = useMemo(() => {
    if (!posts || !index || !searchIndex) return [];
    return applyFilters(posts, kind, filters, index.rates, searchIds(searchIndex, filters.q));
  }, [posts, index, searchIndex, kind, filters]);
  const currencies = useMemo(() => {
    const known = index ? Object.keys(index.rates.cad_per_unit) : COMMON_CURRENCIES;
    return [...COMMON_CURRENCIES.filter((code) => known.includes(code)), ...known.filter((code) => !COMMON_CURRENCIES.includes(code)).sort()];
  }, [index]);

  // Any change other than turning the page starts again from the first page.
  const update = useCallback((changes: Partial<FilterState>) => {
    setFilters((current) => ({ ...current, page: 1, ...changes }));
  }, []);
  const previewing =
    !posts && !error && preview?.month === month && serializeFilters({ ...filters, month: null }) === '';
  const total = previewing ? preview.total : results.length;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const shown = previewing ? preview.posts : results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const detailed = shown.filter((post) => !isBrief(post));
  const briefShown = shown.filter(isBrief);
  const resultsBrief = useMemo(() => results.filter(isBrief).length, [results]);
  const briefTotal = previewing ? preview.brief : resultsBrief;
  const listed = posts !== null || previewing;
  const turnPage = (next: number) => {
    update({ page: next });
    resultsTop.current?.scrollIntoView({ block: 'start' });
  };
  const loadHistory = useCallback((other: string) => loadMonth(kind, other), [kind]);
  const tabLink = (other: Kind) => `${BASE}${other}/${month ? `?month=${month}` : ''}`;
  const filterPanel = <Filters kind={kind} posts={posts ?? []} filters={filters} update={update} />;

  return (
    <>
      <header class={hideBar ? 'bar hidden' : 'bar'} ref={bar}>
        <div class="wrap">
          <a class="mark" href={`${BASE}hiring/`}>
            hacker<span>jobs</span>
          </a>
          <nav class="tabs" aria-label="Board">
            {(['hiring', 'seeking'] as Kind[]).map((other) => (
              <a key={other} href={tabLink(other)} aria-current={other === kind ? 'page' : undefined}>
                {LABELS[other]}
                {month && index?.months[month]?.[other] !== undefined && (
                  <span class="count">{index.months[month][other]}</span>
                )}
              </a>
            ))}
          </nav>
          <div class="controls">
            <label class="field">
              <span class="label">Month</span>
              <select class="input" value={month ?? ''} onChange={(event) => update({ month: event.currentTarget.value })}>
                {available.map((value) => <option key={value} value={value}>{`${monthLabel(value, 'short')} ${value.slice(0, 4)}`}</option>)}
              </select>
            </label>
            <label class="field">
              <span class="label">Currency</span>
              <select class="input" value={filters.currency} onChange={(event) => update({ currency: event.currentTarget.value })}>
                {currencies.map((code) => <option key={code} value={code}>{code}</option>)}
              </select>
            </label>
            <ThemeSwitch />
            <Out href={REPO} class="repo">
              <GitHubIcon />
              <span class="visually-hidden">Source on GitHub</span>
            </Out>
          </div>
        </div>
      </header>
      <Banner updated={index?.generated_at ?? null} />

      <main id="main" class="wrap">
        <form class="search" role="search" onSubmit={(event) => event.preventDefault()}>
          <label class="field">
            <span class="label">Search</span>
            <input class="input" type="search" value={filters.q}
              placeholder={hiring ? 'Roles, companies, technologies' : 'Roles, technologies, interests'}
              onInput={(event) => update({ q: event.currentTarget.value })} />
          </label>
          <label class="field">
            <span class="label">Location</span>
            <input class="input" type="text" value={filters.location} placeholder="City, country or region"
              onInput={(event) => update({ location: event.currentTarget.value })} />
          </label>
        </form>

        <div class="layout">
          <aside class="sidebar" aria-label="Filters">{filterPanel}</aside>
          <section class="results" aria-label="Results" aria-busy={!listed && !error} ref={resultsTop}>
            <div class="summary">
              <h1>
                {listed ? total.toLocaleString('en-US') : '…'} {hiring ? 'jobs' : 'candidates'}
              </h1>
              {month && <span class="label">{monthLabel(month)}</span>}
              <p class="notice">
                Details are read from each post by rules and AI, which can make mistakes. Check the original post
                before you apply or reach out.
              </p>
              <button class="button quiet filters-button" type="button" onClick={() => drawer.current?.showModal()}>
                Filters
              </button>
              {hiring && (
                <label class="sort">
                  <span class="label">Sort</span>
                  <select class="input" value={filters.sort}
                    onChange={(event) => update({ sort: event.currentTarget.value === 'pay' ? 'pay' : 'newest' })}>
                    <option value="newest">Newest</option>
                    <option value="pay">Highest pay</option>
                  </select>
                </label>
              )}
            </div>
            {error && <p class="status" role="alert">{error}</p>}
            {!error && !listed && <p class="status">Loading…</p>}
            {posts && !results.length && <p class="status">No posts match these filters.</p>}
            {index &&
              detailed.map((post) =>
                hiring ? (
                  <JobCard key={post.id} post={post as HiringPost} currency={filters.currency} rates={index.rates} onHistory={setHistory} />
                ) : (
                  <CandidateCard key={post.id} post={post as SeekingPost} currency={filters.currency} rates={index.rates} onHistory={setHistory} />
                ),
              )}
            {briefShown.length > 0 && <BriefList posts={briefShown} total={briefTotal} />}
            {pageCount > 1 && <Pagination page={page} count={pageCount} onPage={turnPage} />}
          </section>
        </div>
      </main>

      <dialog ref={drawer} class="drawer" aria-labelledby="filters-title">
        <div class="dialog-head">
          <h2 id="filters-title">Filters</h2>
          <button class="close" type="button" aria-label="Close" onClick={() => drawer.current?.close()}>
            <CloseIcon />
          </button>
        </div>
        <div class="dialog-body">{filterPanel}</div>
      </dialog>

      {index && (
        <HistoryDialog post={history} loadMonth={loadHistory} currency={filters.currency} rates={index.rates}
          onClose={() => setHistory(null)} />
      )}
      <StarBox />
    </>
  );
}
