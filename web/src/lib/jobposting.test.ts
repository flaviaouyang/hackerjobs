import { describe, expect, test } from 'bun:test';
import { jobPostingLd, jobTitle } from './jobposting';
import { job } from './testing';
import type { Role } from './types';

const role = (title: string, extra: Partial<Role> = {}): Role => ({
  title, pay: null, locations: [], apply_url: null, apply_email: null, seniority: null, category: 'Engineering', ...extra,
});
const DAY = 1_798_761_600; // 2027-01-01T00:00:00Z

describe('jobPostingLd', () => {
  test('describes a single onsite role with pay', () => {
    const post = job(DAY, {
      company: 'Acme', company_website: 'acme.io', roles: [role('Senior Engineer')], locations: ['Berlin, Germany'],
      remote: 'onsite', employment_types: ['full-time'], pay: { min: 90_000, max: 110_000, currency: 'EUR', period: 'year' },
    }, { posted_at: DAY, html: '<p>Acme | Senior Engineer' });
    expect(jobPostingLd(post)).toEqual({
      '@type': 'JobPosting',
      title: 'Senior Engineer',
      description: '<p>Acme | Senior Engineer',
      datePosted: '2027-01-01T00:00:00.000Z',
      validThrough: '2027-03-02T00:00:00.000Z',
      hiringOrganization: { '@type': 'Organization', name: 'Acme', sameAs: 'https://acme.io' },
      employmentType: ['FULL_TIME'],
      jobLocation: [{ '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: 'Berlin, Germany' } }],
      baseSalary: {
        '@type': 'MonetaryAmount', currency: 'EUR',
        value: { '@type': 'QuantitativeValue', minValue: 90_000, maxValue: 110_000, unitText: 'YEAR' },
      },
      directApply: false,
    });
  });

  test('gives remote jobs the regions applicants may live in', () => {
    const post = job(1, { company: 'Acme', roles: [role('Engineer')], remote: 'remote', locations: ['US'] });
    expect(jobPostingLd(post)).toMatchObject({
      jobLocationType: 'TELECOMMUTE',
      applicantLocationRequirements: [{ '@type': 'AdministrativeArea', name: 'US' }],
    });
  });

  test('skips posts that are not one open job of a named company with a place', () => {
    expect(jobPostingLd(job(1, { company: null, roles: [role('Engineer')], remote: 'remote' }))).toBeNull();
    expect(jobPostingLd(job(2, { roles: [role('Engineer'), role('Designer')], remote: 'remote' }))).toBeNull();
    expect(jobPostingLd(job(3, { roles: [role('Engineer')], remote: 'onsite' }))).toBeNull();
    expect(jobPostingLd(job(4, { roles: [role('Engineer')], remote: 'remote', applications_closed: true }))).toBeNull();
  });
});

test('jobTitle names the role, company, place and thread', () => {
  const post = job(1, { company: 'Acme', roles: [role('Engineer')], locations: ['Berlin, Germany'] });
  expect(jobTitle(post, '2026-12')).toBe('Engineer at Acme · Berlin, Germany · HN Who is hiring December 2026');
  expect(jobTitle(job(2, { company: null, remote: 'remote' }), '2026-12')).toBe('Job · Remote · HN Who is hiring December 2026');
});
