import type { HiringFields, HiringPost } from './types';

/** A hiring post for tests, with every field empty unless given. */
export function job(id: number, fields: Partial<HiringFields>, extra: Partial<HiringPost> = {}): HiringPost {
  const base: HiringFields = {
    post_type: 'job_ad', role_categories: [], company: `Company ${id}`, company_website: null, company_description: null, industries: [],
    company_stage: null, funding: null, valuation: null, investors: [], team_size: null, founded_year: null,
    roles: [], locations: [], remote: null, employment_types: [], pay: null, technologies: [],
    min_experience_years: null, languages: [], work_authorization: null, security_clearance: null,
    timezone: null, hours: null, education: null, equity: null, equity_details: null, benefits: [],
    visa_sponsorship: null, relocation_support: null, interview_process: null, contact: null,
    application_instructions: null, applications_closed: null, seniority: [], contact_email: null,
  };
  return { id, author: `user${id}`, posted_at: id, html: '', key: null, new: true, repost_of: null, history: [], fields: { ...base, ...fields }, ...extra };
}
