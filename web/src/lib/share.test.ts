import { describe, expect, test } from 'bun:test';
import { shareLinks } from './share';

describe('shareLinks', () => {
  test('encodes the link and text for every platform', () => {
    const links = shareLinks('https://example.com/a b/', 'Jobs & people');
    expect(links.x).toBe('https://x.com/intent/post?text=Jobs%20%26%20people&url=https%3A%2F%2Fexample.com%2Fa%20b%2F');
    expect(links.linkedin).toBe('https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fexample.com%2Fa%20b%2F');
    expect(links.bluesky).toBe('https://bsky.app/intent/compose?text=Jobs%20%26%20people%20https%3A%2F%2Fexample.com%2Fa%20b%2F');
    expect(links.reddit).toBe('https://www.reddit.com/submit?url=https%3A%2F%2Fexample.com%2Fa%20b%2F&title=Jobs%20%26%20people');
  });
});
