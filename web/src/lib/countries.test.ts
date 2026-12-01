import { expect, test } from 'bun:test';
import { countries } from './countries';

test.each([
  ['US', ['US']],
  ['U.S.', ['US']],
  ['United States', ['US']],
  ['Athens, Greece', ['GR']],
  ['London, UK', ['GB']],
  ['San Francisco, CA', ['US']],
  ['Portland, OR', ['US']],
  ['Atlanta, Georgia', ['US']],
  ['Vancouver, BC', ['CA']],
  ['NYC preferred', ['US']],
  ['Paris HQ', ['FR']],
  ['US/Canada', ['US', 'CA']],
  ['Germany or Netherlands', ['DE', 'NL']],
  ['Alabama, Florida, Texas', ['US']],
  ['Wilmington, DE', ['US']],
  ['Toronto, ON', ['CA']],
  ['San Francisco Bay Area', ['US']],
])('%s names %p', (location, expected) => {
  expect(countries(location)).toEqual(expected);
});

test.each(['Europe', 'EU', 'LATAM', 'North America', 'CA', 'Georgia', 'Tbilisi, Georgia', 'UTC-1 to UTC+3', 'work from anywhere', '', 'Berlin, DE', 'Toronto, CA', 'London, Ontario'])(
  '%p names no certain country',
  (location) => {
    expect(countries(location)).toEqual([]);
  },
);
