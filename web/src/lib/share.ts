export type Platform = 'x' | 'linkedin' | 'bluesky' | 'reddit';

/** Each platform's share page for a link, filled in with the link and a line of text. */
export function shareLinks(url: string, text: string): Record<Platform, string> {
  const link = encodeURIComponent(url);
  const line = encodeURIComponent(text);
  return {
    x: `https://x.com/intent/post?text=${line}&url=${link}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${link}`,
    bluesky: `https://bsky.app/intent/compose?text=${encodeURIComponent(`${text} ${url}`)}`,
    reddit: `https://www.reddit.com/submit?url=${link}&title=${line}`,
  };
}
