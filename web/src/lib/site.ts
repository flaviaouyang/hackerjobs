/** The site's base path, always ending in a slash. */
export const BASE = import.meta.env.BASE_URL.replace(/\/?$/, '/');

/** Absolute URL of the site's home, such as https://flaviaouyang.github.io/hackerjobs/. */
export const HOME = new URL(BASE, import.meta.env.SITE).href;

/** What the site is, for search results and structured data. */
export const SITE_DESCRIPTION =
  "A job board for Hacker News' monthly Who is hiring? and Who wants to be hired? threads, searchable by role, pay, location, remote work and technology.";
