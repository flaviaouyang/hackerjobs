import type { ComponentChildren } from 'preact';
import { type CountedClick, countClick } from '../lib/analytics';
import { useState } from 'preact/hooks';
import { type Link, monthLabel, REPO, reportUrl, unscramble } from '../lib/format';
import { displayPay } from '../lib/money';
import type { Pay, Post, Rates } from '../lib/types';

export type Detail = [string, ComponentChildren];

export { REPO };

/** An × for close and dismiss buttons. */
export function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

/** The GitHub mark. */
export function GitHubIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

/** A quiet link to report a card that doesn't match its post, via the repo's issue form. */
export function ReportLink({ id, name }: { id: number; name: string }) {
  return (
    <Out href={reportUrl(id, name)} class="report" label="Report a mistake on this card">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
        stroke-linejoin="round" aria-hidden="true">
        <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
      </svg>
      Report a mistake
    </Out>
  );
}

/** A label/value list that skips empty values. */
export function Details({ items, class: className }: { items: Detail[]; class?: string }) {
  const shown = items.filter(([, value]) => value !== null && value !== undefined && value !== '' && value !== false);
  if (!shown.length) return null;
  return (
    <dl class={className}>
      {shown.map(([label, value]) => [
        <dt key={`${label}-t`} class="label">{label}</dt>,
        <dd key={`${label}-d`}>{value}</dd>,
      ])}
    </dl>
  );
}

/** The post as written on HN; its HTML was sanitized with nh3 when it was ingested. */
export function FullPost({ html }: { html: string }) {
  return <div class="post-body" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Tech({ names }: { names: string[] }) {
  if (!names.length) return null;
  return (
    <ul class="tech" aria-label="Technologies">
      {names.map((name) => <li key={name}>{name}</li>)}
    </ul>
  );
}

export function PayBlock({ pay, currency, rates }: { pay: Pay; currency: string; rates: Rates }) {
  const shown = displayPay(pay, currency, rates);
  return (
    <div class="pay">
      <strong>{shown.main}</strong>
      <span class="label">{shown.original ? `${shown.original} ${shown.period}` : shown.period}</span>
    </div>
  );
}

/** "Also posted in Oct" or "Also posted in 6 months", opening the poster's history. */
export function HistoryBadge({ post, onOpen, verb = 'posted', class: className = 'badge history' }: {
  post: Post;
  onOpen: () => void;
  verb?: string;
  class?: string;
}) {
  const others = [...new Set(post.history.map((entry) => entry.month))].sort();
  if (!others.length) return null;
  const when = others.length === 1 ? monthLabel(others[0], 'short') : `${others.length} months`;
  return (
    <button class={className} type="button" onClick={onOpen}
      title={others.map((month) => monthLabel(month)).join(', ')}>
      Also {verb} in {when}
    </button>
  );
}

/** The arrow after links that open a new tab. */
export function Ext() {
  return <span class="ext" aria-hidden="true">↗</span>;
}

/** A mail link whose address is unscrambled only when someone hovers, focuses or taps it. */
export function MailLink({ scrambled, class: className, count, children }: {
  scrambled: string;
  class?: string;
  count?: CountedClick;
  children: ComponentChildren;
}) {
  const [href, setHref] = useState<string | null>(null);
  const reveal = () => {
    const mailto = `mailto:${unscramble(scrambled)}`;
    setHref(mailto);
    return mailto;
  };
  return (
    <a class={className} href={href ?? '#email'} onPointerEnter={reveal} onFocus={reveal} onTouchStart={reveal}
      onClick={(event) => {
        if (count) countClick(count);
        if (href) return;
        // Clicked before any hover or focus, e.g. by assistive technology: open the address now.
        event.preventDefault();
        window.location.href = reveal();
      }}>
      {children}
    </a>
  );
}

/** A web link in a new tab, or a mail link for a scrambled address. */
export function LinkTo({ link, class: className, count, children }: {
  link: Link;
  class?: string;
  count?: CountedClick;
  children: ComponentChildren;
}) {
  if (link.scrambled !== undefined) {
    return <MailLink scrambled={link.scrambled} class={className} count={count}>{children}</MailLink>;
  }
  return <Out href={link.href} class={className} count={count}>{children}</Out>;
}

/** A link that opens in a new tab, optionally counted as a click event; `label` names an icon-only link. */
export function Out({ href, class: className, count, label, children }: {
  href: string;
  class?: string;
  count?: CountedClick;
  label?: string;
  children: ComponentChildren;
}) {
  return (
    <a class={className} target="_blank" rel="noopener noreferrer" href={href} aria-label={label} title={label}
      onClick={count && (() => countClick(count))}>
      {children}
    </a>
  );
}
