import type { Index } from './types';

const REPO = 'https://github.com/flaviaouyang/hackerjobs';

/**
 * Schema.org Dataset describing the board's data, which answer engines and dataset search cite.
 *
 * @param home Absolute URL of the site root
 * @param index The exported index, for its months and update time; absent when not exported
 */
export function datasetLd(home: string, index?: Index): Record<string, unknown> {
  const months = index ? Object.keys(index.months).sort() : [];
  return {
    '@type': 'Dataset',
    name: 'Hacker News Who is hiring and Who wants to be hired posts, parsed',
    description:
      "Every top-level post in Hacker News' monthly Who is hiring? and Who wants to be hired? threads since January 2026, parsed by rules and AI into roles, pay, location, remote work, technologies, company stage and industry. Updated several times a day while a thread is new.",
    url: home,
    isAccessibleForFree: true,
    // The README's terms: MIT for the parsing, while each post's text stays its author's.
    license: `${REPO}#license`,
    creator: { '@type': 'Person', name: 'Flavia Ouyang', url: 'https://github.com/flaviaouyang' },
    isBasedOn: 'https://news.ycombinator.com/submitted?id=whoishiring',
    sameAs: REPO,
    ...(months.length && { temporalCoverage: `${months[0]}/${months.at(-1)}` }),
    ...(index && { dateModified: index.generated_at }),
    distribution: {
      '@type': 'DataDownload',
      encodingFormat: 'application/json',
      contentUrl: new URL('data/index.json', home).href,
    },
  };
}
