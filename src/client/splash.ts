/** Inline feed splash (no Phaser). Opens the expanded game view on Play. */
import './styles/tokens.css';
import './splash.css';
import { context, requestExpandedMode } from '@devvit/web/client';
import { blueprintSketchSvg, emblemLayersSvg, wordmarkSvg } from './ui/brand.ts';

const MUSIC_SRC = 'assets/audio/music/main-gameplay-theme.mp3';
const MUSIC_VOLUME = 0.35;

function postTitle(): string | null {
  try {
    const pd: unknown = context.postData;
    if (typeof pd === 'object' && pd !== null && 'title' in pd && typeof pd.title === 'string') {
      const t = pd.title.trim();
      return t ? t.slice(0, 80) : null;
    }
  } catch {
    /* not running inside Reddit */
  }
  return null;
}

/** The game's saved mute (`rr:audio`), if any. */
function savedMuted(): boolean {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem('rr:audio') ?? 'null');
    return typeof raw === 'object' && raw !== null && 'muted' in raw && raw.muted === true;
  } catch {
    return false;
  }
}

const root = document.getElementById('splash');
const sketch = document.getElementById('splash-sketch');
const brand = document.getElementById('splash-brand');
const title = document.getElementById('splash-title');
const play = document.getElementById('splash-play');
const musicBtn = document.getElementById('splash-music');

// Static, trusted brand SVG markup only.
if (sketch) sketch.innerHTML = blueprintSketchSvg();
if (brand) {
  const em = emblemLayersSvg(96);
  brand.innerHTML = `<span class="rr-splash-emblem"><span class="rr-em-l rr-em-l--gear">${em.gear}</span><span class="rr-em-l rr-em-l--ball">${em.ball}</span></span><span class="rr-splash-word">${wordmarkSvg()}</span>`;
}
if (title) title.textContent = postTitle() ?? 'Today’s challenge';

// ---- Visibility: pause every CSS animation (and music) when not on screen.
let onScreen = false;
let pageShown = document.visibilityState === 'visible';
const listeners: (() => void)[] = [];
function visible(): boolean {
  return onScreen && pageShown;
}
function syncVisibility(): void {
  root?.classList.toggle('is-paused', !visible());
  for (const fn of listeners) fn();
}
root?.classList.add('is-paused');
if (root && 'IntersectionObserver' in window) {
  new IntersectionObserver(
    (entries) => {
      const e = entries[entries.length - 1];
      if (e) onScreen = e.isIntersecting;
      syncVisibility();
    },
    { threshold: 0.05 }
  ).observe(root);
} else {
  onScreen = true;
  syncVisibility();
}
document.addEventListener('visibilitychange', () => {
  pageShown = document.visibilityState === 'visible';
  syncVisibility();
});

// ---- Opt-in music. Nothing is created or downloaded until the speaker is tapped.
let audio: HTMLAudioElement | null = null;
let want = false; // user has the toggle on
let leaving = false; // Play pressed: the expanded game owns audio now
let fadeRaf = 0;
const autoResume = !savedMuted();

function fadeTo(target: number, ms: number, done?: () => void): void {
  const a = audio;
  if (!a) return;
  cancelAnimationFrame(fadeRaf);
  if (document.hidden || ms <= 0) {
    a.volume = target;
    done?.();
    return;
  }
  const from = a.volume;
  const t0 = performance.now();
  const step = (now: number) => {
    // rAF timestamps can precede t0 by a frame; clamp so volume stays in [0, 1].
    const k = Math.max(0, Math.min(1, (now - t0) / ms));
    a.volume = Math.max(0, Math.min(1, from + (target - from) * k));
    if (k < 1) fadeRaf = requestAnimationFrame(step);
    else done?.();
  };
  fadeRaf = requestAnimationFrame(step);
}

function setButton(on: boolean): void {
  if (!(musicBtn instanceof HTMLButtonElement)) return;
  musicBtn.setAttribute('aria-pressed', String(on));
  musicBtn.setAttribute('aria-label', on ? 'Mute music' : 'Play music');
}

function applyMusic(): void {
  const a = audio;
  if (!a) return;
  const shouldPlay = want && !leaving && visible();
  musicBtn?.classList.toggle('is-playing', shouldPlay);
  if (shouldPlay) {
    if (a.paused) {
      a.volume = 0;
      a.play().then(
        () => (want && !leaving && visible() ? fadeTo(MUSIC_VOLUME, 1200) : a.pause()),
        () => {
          want = false;
          setButton(false);
          musicBtn?.classList.remove('is-playing');
        }
      );
    } else fadeTo(MUSIC_VOLUME, 600);
  } else if (!a.paused) {
    fadeTo(0, document.hidden ? 0 : 450, () => {
      if (!(want && !leaving && visible())) a.pause();
    });
  }
}

listeners.push(() => {
  // Without saved permission (game muted), going off screen turns the toggle off.
  if (!visible() && want && !autoResume) {
    want = false;
    setButton(false);
  }
  applyMusic();
});

if (musicBtn instanceof HTMLButtonElement) {
  musicBtn.addEventListener('click', () => {
    want = !want;
    leaving = false;
    setButton(want);
    if (want && !audio) {
      audio = new Audio();
      audio.preload = 'auto';
      audio.loop = true;
      audio.volume = 0;
      audio.src = MUSIC_SRC;
    }
    applyMusic();
  });
}

window.addEventListener('pagehide', () => {
  cancelAnimationFrame(fadeRaf);
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio = null;
  }
});

if (play instanceof HTMLButtonElement) {
  play.addEventListener('click', (e) => {
    leaving = true;
    try {
      requestExpandedMode(e, 'game');
    } catch {
      play.disabled = true;
      const label = play.querySelector('span');
      if (label) label.textContent = 'Open in Reddit to play';
    }
    applyMusic();
  });
}
