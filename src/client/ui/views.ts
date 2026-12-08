/** Daily Event and Leaderboard views (shown in place of the stage). */
import type {
  BootstrapResponse,
  LeaderboardMetric,
  LeaderboardResponse,
  LeaderboardRow,
  LeaderboardScope,
} from '../../shared/api.ts';
import type { Api } from '../api/client.ts';
import { ApiRequestError } from '../api/client.ts';
import { button, clear, h, svgIcon } from './dom.ts';
import { difficultyLabel, formatCount, formatCountdown, formatDateKey, formatSeconds, plural, userLabel } from './format.ts';
import { ICONS } from './icons.ts';
import { createThumbnail } from './thumbnail.ts';

function errorText(err: unknown): string {
  return err instanceof ApiRequestError ? err.message : 'Something went wrong.';
}

function rowValue(r: LeaderboardRow): string {
  if (r.unit === 'ms') return formatSeconds(r.value);
  if (r.unit === 'clears') return plural(r.value, 'clear');
  return plural(r.value, 'play');
}

export function renderRows(target: HTMLElement, res: LeaderboardResponse, emptyText: string, limit?: number): void {
  clear(target);
  const rows = limit ? res.rows.slice(0, limit) : res.rows;
  if (!rows.length) {
    target.append(h('div', { cls: 'rr-empty' }, [svgIcon(ICONS.trophy, 'rr-icon rr-empty-icon'), h('p', { text: emptyText })]));
    return;
  }
  const ol = h('ol', { cls: 'rr-lb-list' });
  const rowEl = (r: LeaderboardRow) =>
    h('li', { cls: `rr-lb-row${r.isViewer ? ' is-viewer' : ''}${r.rank <= 3 ? ` rr-lb-top rr-lb-top${r.rank}` : ''}` }, [
      h('span', { cls: 'rr-lb-rank', text: `#${r.rank}` }),
      h('span', { cls: 'rr-lb-name', text: userLabel(r.name) }),
      r.isViewer ? h('span', { cls: 'rr-chip rr-chip--you', text: 'You' }) : null,
      h('span', { cls: 'rr-lb-value', text: rowValue(r) }),
    ]);
  for (const r of rows) ol.append(rowEl(r));
  target.append(ol);
  const vr = res.viewerRow;
  if (vr && !rows.some((r) => r.isViewer)) {
    target.append(h('p', { cls: 'rr-lb-gap', text: 'Your position' }), h('ol', { cls: 'rr-lb-list' }, [rowEl(vr)]));
  }
}

export type DailyView = {
  el: HTMLElement;
  render: (b: BootstrapResponse, serverOffsetMs: number) => void;
  show: () => void;
  stop: () => void;
};

export function createDailyView(opts: { api: Api; onPlay: () => void; onRefresh: () => void }): DailyView {
  const el = h('section', { cls: 'rr-view rr-panel', attrs: { 'aria-labelledby': 'rr-daily-title' } });
  let timer: number | null = null;
  let boot: BootstrapResponse | null = null;
  let offset = 0;
  const countdown = h('span', { cls: 'rr-countdown', attrs: { role: 'timer', 'aria-live': 'off' } });
  const lbBox = h('div', { cls: 'rr-daily-lb' });
  let shown = '';
  /** Per-character spans so only the digits that change flip. */
  function setCountdown(text: string) {
    if (text === shown) return;
    const prev = shown;
    shown = text;
    if (prev.length !== text.length || !/\d/.test(text)) {
      countdown.textContent = text;
      return;
    }
    const spans = countdown.children;
    if (spans.length !== text.length) {
      clear(countdown);
      for (const ch of text) countdown.append(h('span', { cls: 'rr-cd-ch', text: ch }));
      return;
    }
    for (let i = 0; i < text.length; i++) {
      const ch = text.charAt(i);
      if (prev.charAt(i) === ch) continue;
      const next = h('span', { cls: 'rr-cd-ch is-flip', text: ch });
      spans[i]?.replaceWith(next);
    }
  }

  function tick() {
    if (!boot) return;
    const left = boot.daily.resetsAt - (Date.now() + offset);
    if (left <= 0) {
      setCountdown('New machine ready!');
      if (timer !== null) window.clearInterval(timer);
      timer = null;
      return;
    }
    setCountdown(formatCountdown(left));
  }

  function loadLb() {
    clear(lbBox);
    lbBox.append(h('p', { cls: 'rr-muted', text: 'Loading today’s fastest…' }));
    opts.api
      .leaderboard('daily', 'fastest')
      .then((res) => renderRows(lbBox, res, 'No clears yet — be the first!', 5))
      .catch((err: unknown) => {
        clear(lbBox);
        lbBox.append(
          h('div', { cls: 'rr-empty rr-empty--error', attrs: { role: 'alert' } }, [
            h('p', { text: `Couldn't load the leaderboard. ${errorText(err)}` }),
            button('Retry', { cls: 'rr-btn--ghost', icon: ICONS.reset }, loadLb),
          ])
        );
      });
  }

  function render(b: BootstrapResponse, serverOffsetMs: number) {
    boot = b;
    offset = serverOffsetMs;
    clear(el);
    const c = b.daily.challenge;
    const v = c.viewer;
    const left = b.daily.resetsAt - (Date.now() + offset);
    const refresh = left <= 0 ? button('Load the new machine', { cls: 'rr-btn--ghost', icon: ICONS.reset }, opts.onRefresh) : null;
    el.append(
      h('div', { cls: 'rr-view-head' }, [
        svgIcon(ICONS.calendarBadge, 'rr-icon rr-badge-icon'),
        h('div', {}, [
          h('h2', { cls: 'rr-view-title', text: 'Daily Event', attrs: { id: 'rr-daily-title' } }),
          h('p', { cls: 'rr-muted', text: `${formatDateKey(b.daily.dateKey)} · UTC` }),
        ]),
      ]),
      h('div', { cls: 'rr-daily-grid' }, [
        h('div', { cls: 'rr-daily-card' }, [
          createThumbnail(c.blueprint, 360, 135, `Preview of ${c.title}`),
          h('h3', { cls: 'rr-daily-name', text: c.title }),
          c.description ? h('p', { cls: 'rr-muted', text: c.description }) : null,
          h('div', { cls: 'rr-daily-facts' }, [
            h('span', { cls: `rr-chip rr-chip--${c.difficulty}`, text: difficultyLabel(c.difficulty) }),
            h('span', { cls: 'rr-fact', text: `${formatCount(b.community.dailyClears)} ${b.community.dailyClears === 1 ? 'clear' : 'clears'} today` }),
            h('span', { cls: 'rr-fact', text: `${formatCount(c.stats.players)} ${c.stats.players === 1 ? 'player' : 'players'}` }),
          ]),
          h('div', { cls: 'rr-daily-you' }, [
            h('strong', { text: 'You: ' }),
            v.cleared
              ? `Cleared${v.personalBestMs !== null ? ` · best ${formatSeconds(v.personalBestMs)}` : ''}`
              : b.username
                ? 'Not cleared yet'
                : 'Log in to Reddit to record your clears',
          ]),
          h('div', { cls: 'rr-daily-actions' }, [
            button('Play today’s challenge', { cls: 'rr-btn--run', icon: ICONS.play }, opts.onPlay),
            refresh,
          ]),
        ]),
        h('div', { cls: 'rr-daily-side' }, [
          h('div', { cls: 'rr-reset-box' }, [
            svgIcon(ICONS.clock, 'rr-icon'),
            h('div', {}, [h('p', { cls: 'rr-muted', text: 'Next machine in' }), countdown]),
          ]),
          h('p', { cls: 'rr-muted rr-small', text: 'New machine every day at 00:00 UTC. Everyone in this community gets the same machine, so times are directly comparable.' }),
          h('h3', { cls: 'rr-sub-title', text: 'Today’s fastest' }),
          lbBox,
        ]),
      ])
    );
    tick();
    if (timer === null && left > 0) timer = window.setInterval(tick, 1000);
  }

  return {
    el,
    render,
    show: () => {
      if (boot && timer === null && boot.daily.resetsAt - (Date.now() + offset) > 0) timer = window.setInterval(tick, 1000);
      tick();
      loadLb();
    },
    stop: () => {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
    },
  };
}

type LbFilter = { key: string; label: string; scope: LeaderboardScope; metric: LeaderboardMetric };
const FILTERS: readonly LbFilter[] = [
  { key: 'daily', label: 'Today’s fastest', scope: 'daily', metric: 'fastest' },
  { key: 'clears', label: 'Most clears', scope: 'all', metric: 'clears' },
  { key: 'creators', label: 'Top creators', scope: 'all', metric: 'creators' },
];

export type LeaderboardView = { el: HTMLElement; show: () => void };

export function createLeaderboardView(api: Api): LeaderboardView {
  let current: LbFilter = FILTERS[0] ?? { key: 'daily', label: 'Today’s fastest', scope: 'daily', metric: 'fastest' };
  let seq = 0;
  const desc = h('p', { cls: 'rr-muted rr-lb-desc' });
  const body = h('div', { cls: 'rr-lb-body', attrs: { 'aria-live': 'polite' } });
  const seg = h('div', { cls: 'rr-seg rr-seg--wide', attrs: { role: 'tablist', 'aria-label': 'Leaderboard metric' } });
  const btns: HTMLButtonElement[] = [];
  FILTERS.forEach((f, i) => {
    const b = h('button', {
      cls: 'rr-seg-btn',
      text: f.label,
      attrs: { type: 'button', role: 'tab', 'aria-selected': String(i === 0), tabindex: i === 0 ? '0' : '-1' },
    });
    b.addEventListener('click', () => {
      current = f;
      btns.forEach((x, j) => {
        x.setAttribute('aria-selected', String(j === i));
        x.tabIndex = j === i ? 0 : -1;
      });
      load();
    });
    b.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const n = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
      n?.click();
      n?.focus();
    });
    btns.push(b);
    seg.append(b);
  });

  const el = h('section', { cls: 'rr-view rr-panel', attrs: { 'aria-labelledby': 'rr-lb-title' } }, [
    h('div', { cls: 'rr-view-head' }, [
      svgIcon(ICONS.trophy, 'rr-icon rr-view-icon'),
      h('h2', { cls: 'rr-view-title', text: 'Leaderboard', attrs: { id: 'rr-lb-title' } }),
    ]),
    seg,
    desc,
    body,
  ]);

  function load() {
    const my = ++seq;
    desc.textContent = '';
    clear(body);
    for (let i = 0; i < 4; i++) body.append(h('div', { cls: 'rr-skel rr-skel-row', attrs: { 'aria-hidden': 'true' } }));
    api
      .leaderboard(current.scope, current.metric)
      .then((res) => {
        if (my !== seq) return;
        desc.textContent = res.description;
        renderRows(body, res, current.metric === 'creators' ? 'No creators ranked yet — publish a machine!' : 'No clears yet — be the first!');
      })
      .catch((err: unknown) => {
        if (my !== seq) return;
        clear(body);
        body.append(
          h('div', { cls: 'rr-empty rr-empty--error', attrs: { role: 'alert' } }, [
            h('p', { text: `Couldn't load the leaderboard. ${errorText(err)}` }),
            button('Retry', { cls: 'rr-btn--ghost', icon: ICONS.reset }, load),
          ])
        );
      });
  }

  return { el, show: load };
}
