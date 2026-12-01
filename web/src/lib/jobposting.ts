import { countries } from './countries';
import { monthLabel, withScheme } from './format';
import type { HiringPost, Pay } from './types';

// Google drops a job from its listings after validThrough; HN jobs are usually filled or stale by then.
const VALID_DAYS = 60;
const DAY_SECONDS = 86_400;
const EMPLOYMENT: Record<string, string> = {
  'full-time': 'FULL_TIME',
  'part-time': 'PART_TIME',
  contract: 'CONTRACTOR',
  internship: 'INTERN',
};
const PERIOD: Record<string, string> = { year: 'YEAR', month: 'MONTH', day: 'DAY', hour: 'HOUR' };

const isoDate = (seconds: number) => new Date(seconds * 1000).toISOString();

function salary(pay: Pay | null): Record<string, unknown> | null {
  if (!pay?.currency || !pay.period) return null;
  return {
    '@type': 'MonetaryAmount',
    currency: pay.currency,
    value: { '@type': 'QuantitativeValue', minValue: pay.min, maxValue: pay.max, unitText: PERIOD[pay.period] },
  };
}

/** An onsite location as a Place, with its country when the name makes it certain. */
function place(name: string): Record<string, unknown> {
  const [country, ...more] = countries(name);
  return {
    '@type': 'Place',
    address: { '@type': 'PostalAddress', addressLocality: name, ...(country && !more.length && { addressCountry: country }) },
  };
}

/**
 * Schema.org JobPosting for an open post with a named company and exactly one role, the only case
 * that is one job on one page as Google requires. Remote jobs need a country applicants may live in;
 * others need a location.
 *
 * @returns The structured data, or null when the post doesn't qualify
 */
export function jobPostingLd(post: HiringPost): Record<string, unknown> | null {
  const fields = post.fields;
  const [role, ...others] = fields.roles;
  const remote = fields.remote === 'remote';
  const locations = role?.locations.length ? role.locations : fields.locations;
  const applicantCountries = remote ? [...new Set(locations.flatMap(countries))] : [];
  if (!fields.company || !role || others.length || fields.applications_closed
    || (remote ? !applicantCountries.length : !locations.length)) {
    return null;
  }
  const pay = salary(role.pay ?? fields.pay);
  return {
    '@type': 'JobPosting',
    title: role.title,
    description: post.html,
    datePosted: isoDate(post.posted_at),
    validThrough: isoDate(post.posted_at + VALID_DAYS * DAY_SECONDS),
    hiringOrganization: {
      '@type': 'Organization',
      name: fields.company,
      ...(fields.company_website && { sameAs: withScheme(fields.company_website) }),
    },
    ...(fields.employment_types.length && {
      employmentType: fields.employment_types.map((kind) => EMPLOYMENT[kind]).filter(Boolean),
    }),
    ...(remote
      ? {
        jobLocationType: 'TELECOMMUTE',
        applicantLocationRequirements: applicantCountries.map((name) => ({ '@type': 'Country', name })),
      }
      : { jobLocation: locations.map(place) }),
    ...(pay && { baseSalary: pay }),
    directApply: false,
  };
}

/** "Senior Engineer at Acme · Berlin", a job page's heading. */
export function jobHeading(post: HiringPost): string {
  const fields = post.fields;
  const role = fields.roles[0]?.title ?? 'Job';
  const who = fields.company ? `${role} at ${fields.company}` : role;
  const where = fields.locations.slice(0, 2).join(', ') || (fields.remote === 'remote' ? 'Remote' : null);
  return [who, where].filter(Boolean).join(' · ');
}

/** The heading plus the thread, "… · HN Who is hiring December 2026", for a job page's title. */
export function jobTitle(post: HiringPost, month: string): string {
  return `${jobHeading(post)} · HN Who is hiring ${monthLabel(month)}`;
}
