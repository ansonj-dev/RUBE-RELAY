/** Right-rail "Community Challenges" feed with Featured / New / Trending. */
import { FEED_SORTS, type ChallengeSummary, type FeedSort } from '../../shared/api.ts';
import type { Api } from '../api/client.ts';
import { ApiRequestError } from '../api/client.ts';
import { button, clear, h, svgIcon } from './dom.ts';
import { clearRate, creatorLabel, difficultyLabel, formatCount } from './format.ts';
import { ICONS } from './icons.ts';
import { createThumbnail } from './thumbnail.ts';

export type Feed = {
  el: HTMLElement;
  refresh: () => void;
  items: () => readonly ChallengeSummary[];
  setActive: (id: string | null) => void;
};

const SORT_LABEL: Record<FeedSort, string> = { featured: 'Featured', new: 'New', trending: 'Trending' };

export function createFeed(opts: {
  api: Api;
  onOpen: (id: string) => void;
  onBuild: () => void;
}): Feed {
  let sort: FeedSort = 'featured';
  let items: ChallengeSummary[] = [];
  let cursor: number | null = null;
  let loading = false;
  let activeId: string | null = null;
  let seq = 0;

  const segBtns = new Map<FeedSort, HTMLButtonElement>();
  const seg = h('div', { cls: 'rr-seg', attrs: { role: 'tablist', 'aria-label': 'Sort community challenges' } });
  for (const s of FEED_SORTS) {
    const b = h('button', {
      cls: 'rr-seg-btn',
      text: SORT_LABEL[s],
      attrs: { type: 'button', role: 'tab', 'aria-selected': String(s === sort), tabindex: s === sort ? '0' : '-1' },
    });
    b.addEventListener('click', () => select(s));
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const i = FEED_SORTS.indexOf(s);
      const next = FEED_SORTS[(i + (e.key === 'ArrowRight' ? 1 : FEED_SORTS.length - 1)) % FEED_SORTS.length];
      if (next) {
        select(next);
        segBtns.get(next)?.focus();
      }
    });
    segBtns.set(s, b);
    seg.append(b);
  }

  const list = h('div', { cls: 'rr-feed-list', attrs: { 'aria-live': 'polite', 'aria-busy': 'false' } });
  const more = button('Load more', { cls: 'rr-btn--ghost rr-feed-more' }, () => load(false));
  more.hidden = true;

  const el = h('section', { cls: 'rr-feed rr-panel', attrs: { 'aria-labelledby': 'rr-feed-title' } }, [
    h('div', { cls: 'rr-rail-head' }, [
      svgIcon(ICONS.flame, 'rr-icon rr-flame'),
      h('h2', { cls: 'rr-rail-title', text: 'Community Challenges', attrs: { id: 'rr-feed-title' } }),
    ]),
    seg,
    list,
    more,
  ]);

  function select(s: FeedSort) {
    if (s === sort && items.length) return;
    sort = s;
    for (const [k, b] of segBtns) {
      b.setAttribute('aria-selected', String(k === s));
      b.tabIndex = k === s ? 0 : -1;
    }
    load(true);
  }

  function skeletons() {
    clear(list);
    for (let i = 0; i < 3; i++) {
      list.append(
        h('div', { cls: 'rr-card rr-card--skeleton', attrs: { 'aria-hidden': 'true' } }, [
          h('div', { cls: 'rr-thumb rr-skel' }),
          h('div', { cls: 'rr-card-body' }, [h('div', { cls: 'rr-skel rr-skel-line' }), h('div', { cls: 'rr-skel rr-skel-line rr-skel-short' })]),
        ])
      );
    }
  }

  function card(c: ChallengeSummary): HTMLElement {
    const rate = clearRate(c.stats);
    const title = h('span', { cls: 'rr-card-title', text: c.title });
    const badges = h('span', { cls: 'rr-card-badges' });
    if (c.featured) badges.append(h('span', { cls: 'rr-star-badge', attrs: { title: 'Featured' } }, [svgIcon(ICONS.star), h('span', { cls: 'rr-sr', text: 'Featured' })]));
    const b = h('button', { cls: 'rr-card', attrs: { type: 'button', 'data-id': c.id } }, [
      createThumbnail(c.blueprint, 112, 64, `Preview of ${c.title}`),
      h('span', { cls: 'rr-card-body' }, [
        title,
        h('span', { cls: 'rr-card-by', text: `By ${creatorLabel(c)}` }),
        h('span', { cls: 'rr-card-meta' }, [
          h('span', { cls: 'rr-card-plays' }, [svgIcon(ICONS.play), `${formatCount(c.stats.attempts)} ${c.stats.attempts === 1 ? 'play' : 'plays'}`]),
          h('span', { cls: `rr-chip rr-chip--${c.difficulty}`, text: difficultyLabel(c.difficulty) }),
          c.kind === 'sample' ? h('span', { cls: 'rr-chip rr-chip--sample', text: 'Sample' }) : null,
          rate !== null ? h('span', { cls: 'rr-card-rate', text: `${rate}% clear` }) : null,
        ]),
      ]),
      badges,
    ]);
    b.setAttribute(
      'aria-label',
      `${c.title} by ${creatorLabel(c)}, ${difficultyLabel(c.difficulty)}, ${c.stats.attempts} plays${rate !== null ? `, ${rate}% clear rate` : ''}${c.featured ? ', featured' : ''}${c.kind === 'sample' ? ', sample' : ''}`
    );
    if (c.id === activeId) b.classList.add('is-active');
    b.addEventListener('click', () => opts.onOpen(c.id));
    return b;
  }

  function render() {
    clear(list);
    if (!items.length) {
      list.append(
        h('div', { cls: 'rr-empty' }, [
          svgIcon(ICONS.wrenchBadge, 'rr-icon rr-empty-icon'),
          h('p', {
            text:
              sort === 'trending'
                ? 'No community machines are trending right now (based on the last 3 days of plays).'
                : sort === 'featured'
                  ? 'No featured machines yet — build one worth featuring.'
                  : 'No community machines yet — build the first one.',
          }),
          button('Build a machine', { cls: 'rr-btn--primary', icon: ICONS.wrench }, opts.onBuild),
        ])
      );
    } else {
      items.forEach((c, i) => {
        const el = card(c);
        el.style.setProperty('--i', String(Math.min(i, 8)));
        list.append(el);
      });
    }
    more.hidden = cursor === null;
  }

  function load(reset: boolean) {
    if (loading && !reset) return;
    const my = ++seq;
    loading = true;
    list.setAttribute('aria-busy', 'true');
    if (reset) {
      items = [];
      cursor = null;
      skeletons();
      more.hidden = true;
    } else {
      more.disabled = true;
    }
    opts.api
      .feed(sort, reset ? 0 : (cursor ?? 0))
      .then((res) => {
        if (my !== seq) return;
        items = reset ? res.items : [...items, ...res.items];
        cursor = res.nextCursor;
        render();
      })
      .catch((err: unknown) => {
        if (my !== seq) return;
        const msg = err instanceof ApiRequestError ? err.message : 'Something went wrong loading challenges.';
        if (reset) {
          clear(list);
          list.append(
            h('div', { cls: 'rr-empty rr-empty--error', attrs: { role: 'alert' } }, [
              h('p', { text: `Couldn't load community challenges. ${msg}` }),
              button('Retry', { cls: 'rr-btn--ghost', icon: ICONS.reset }, () => load(true)),
            ])
          );
        }
      })
      .finally(() => {
        if (my !== seq) return;
        loading = false;
        more.disabled = false;
        list.setAttribute('aria-busy', 'false');
      });
  }

  return {
    el,
    refresh: () => load(true),
    items: () => items,
    setActive(id) {
      activeId = id;
      for (const c of list.querySelectorAll<HTMLElement>('.rr-card[data-id]')) {
        c.classList.toggle('is-active', c.dataset.id === id);
      }
    },
  };
}
