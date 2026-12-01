// Free-text locations ("Berlin, Germany", "US/Canada", "Austin, TX") to ISO 3166-1 alpha-2 codes, for
// Google's JobPosting, which needs a country for every remote job. Names that are ambiguous on their own
// ("CA", "Georgia") are left out; regions ("Europe", "LATAM") too, since which countries they cover is a guess.

const COUNTRIES: Record<string, string> = {
  us: 'US', usa: 'US', 'united states': 'US', 'united states of america': 'US', america: 'US',
  uk: 'GB', 'united kingdom': 'GB', britain: 'GB', 'great britain': 'GB', england: 'GB', scotland: 'GB', wales: 'GB',
  canada: 'CA', mexico: 'MX', brazil: 'BR', argentina: 'AR', chile: 'CL', colombia: 'CO', peru: 'PE',
  uruguay: 'UY', 'costa rica': 'CR', germany: 'DE', france: 'FR', spain: 'ES', portugal: 'PT', italy: 'IT',
  netherlands: 'NL', 'the netherlands': 'NL', belgium: 'BE', luxembourg: 'LU', switzerland: 'CH', austria: 'AT',
  ireland: 'IE', denmark: 'DK', sweden: 'SE', norway: 'NO', finland: 'FI', iceland: 'IS', estonia: 'EE',
  latvia: 'LV', lithuania: 'LT', poland: 'PL', czechia: 'CZ', 'czech republic': 'CZ', slovakia: 'SK',
  hungary: 'HU', romania: 'RO', bulgaria: 'BG', greece: 'GR', cyprus: 'CY', malta: 'MT', croatia: 'HR',
  slovenia: 'SI', serbia: 'RS', ukraine: 'UA', turkey: 'TR', türkiye: 'TR', israel: 'IL', uae: 'AE',
  'united arab emirates': 'AE', egypt: 'EG', nigeria: 'NG', kenya: 'KE', 'south africa': 'ZA', india: 'IN',
  pakistan: 'PK', singapore: 'SG', japan: 'JP', 'south korea': 'KR', korea: 'KR', taiwan: 'TW', 'hong kong': 'HK',
  china: 'CN', vietnam: 'VN', philippines: 'PH', indonesia: 'ID', malaysia: 'MY', thailand: 'TH',
  australia: 'AU', aus: 'AU', 'new zealand': 'NZ',
};

// The part after a comma that names a US state or Canadian province: "Austin, TX", "Vancouver, BC".
// IN (India) is left out of the state codes.
const US_STATE_CODES = new Set(
  'al ak az ar ca co ct de fl ga hi id il ia ks ky la me md ma mi mn ms mo mt ne nv nh nj nm ny nc nd oh ok or pa ri sc sd tn tx ut vt va wa wv wi wy dc'.split(' '),
);

const PROVINCES = new Set([
  'ab', 'bc', 'mb', 'nb', 'nl', 'ns', 'on', 'pe', 'qc', 'sk', 'alberta', 'british columbia', 'manitoba',
  'new brunswick', 'newfoundland', 'nova scotia', 'ontario', 'quebec', 'québec', 'saskatchewan',
]);

// Places named alone that are only in one country. Georgia is left out (also a country).
const PLACES: Record<string, string> = {
  ...Object.fromEntries([
    'alabama', 'alaska', 'arizona', 'arkansas', 'california', 'colorado', 'connecticut', 'delaware', 'florida', 'hawaii',
    'idaho', 'illinois', 'indiana', 'iowa', 'kansas', 'kentucky', 'louisiana', 'maine', 'maryland', 'massachusetts',
    'michigan', 'minnesota', 'mississippi', 'missouri', 'montana', 'nebraska', 'nevada', 'new hampshire', 'new jersey',
    'new mexico', 'new york', 'north carolina', 'north dakota', 'ohio', 'oklahoma', 'oregon', 'pennsylvania',
    'rhode island', 'south carolina', 'south dakota', 'tennessee', 'texas', 'utah', 'vermont', 'virginia', 'washington',
    'west virginia', 'wisconsin', 'wyoming', 'washington dc', 'dc', 'new york city', 'nyc', 'san francisco', 'sf',
    'bay', 'san francisco bay', 'sf bay', 'silicon valley', 'los angeles', 'la', 'san diego', 'seattle', 'chicago',
    'boston', 'austin', 'dallas', 'houston', 'denver', 'atlanta', 'miami', 'portland', 'philadelphia', 'pittsburgh',
    'east coast us', 'west coast us',
  ].map((name) => [name, 'US'])),
  toronto: 'CA', vancouver: 'CA', montreal: 'CA', ottawa: 'CA', waterloo: 'CA', london: 'GB', manchester: 'GB',
  edinburgh: 'GB', berlin: 'DE', munich: 'DE', hamburg: 'DE', paris: 'FR', amsterdam: 'NL',
  zurich: 'CH', geneva: 'CH', vienna: 'AT', barcelona: 'ES', madrid: 'ES', lisbon: 'PT', dublin: 'IE',
  stockholm: 'SE', copenhagen: 'DK', oslo: 'NO', helsinki: 'FI', warsaw: 'PL', prague: 'CZ', athens: 'GR',
  'tel aviv': 'IL', bangalore: 'IN', bengaluru: 'IN', tokyo: 'JP', sydney: 'AU', melbourne: 'AU',
};

const ALTERNATIVES = /[/;&+]|\s+(?:or|and)\s+/;
const NOISE = /\b(?:preferred|hq|only|area|metro|remote|based|in)\b|[.()]/g;

/**
 * The country of one alternative: "Berlin, Germany", "Austin, TX", "Toronto", "UK". A known city whose
 * country disagrees with the state or province after it ("Berlin, DE", "London, Ontario") gives none.
 */
function countryOf(place: string): string | null {
  const parts = place.split(',').map((part) => part.replace(NOISE, '').trim()).filter(Boolean);
  if (!parts.length) return null;
  const whole = parts.join(', ');
  const last = parts[parts.length - 1];
  const named = COUNTRIES[whole] ?? PLACES[whole] ?? COUNTRIES[last];
  if (named) return named;
  const city = PLACES[parts[0]];
  const region = parts.length < 2 ? undefined
    : US_STATE_CODES.has(last) || PLACES[last] === 'US' ? 'US' : PROVINCES.has(last) ? 'CA' : undefined;
  if (region && city && city !== region) return null;
  return region ?? city ?? null;
}

/**
 * The countries a free-text location names, as ISO 3166-1 alpha-2 codes.
 *
 * @example countries('US/Canada') // ['US', 'CA']
 * @example countries('Europe') // []
 * @returns Distinct codes in the order named; empty when none is certain
 */
export function countries(location: string): string[] {
  const codes = location.toLowerCase().split(ALTERNATIVES).map(countryOf);
  return [...new Set(codes.filter((code): code is string => code !== null))];
}
