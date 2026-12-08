/**
 * Rube Relay app shell (UI agent). Plain DOM + CSS. The entrypoint
 * (src/client/app/main.ts) calls startApp({ root, api, createBoard }).
 */
import '../styles/app.css';
import type { BootstrapResponse, ChallengeDetail, ChallengeStats } from '../../shared/api.ts';
import {
  CATALOG,
  DIFFICULTIES,
  LIMITS,
  blankBlueprint,
  countByType,
  deepCloneBlueprint,
  inventoryTotal,
  isPlaceableType,
  type BlueprintComponent,
  type Difficulty,
  type MachineBlueprint,
  type PlaceableType,
  type Solution,
} from '../../shared/blueprint.ts';
import { DAILY_POOL, ONBOARDING_STEPS } from '../../shared/levels/index.ts';
import type { SimOutcome } from '../../shared/sim/types.ts';
import {
  validateBlueprint,
  validateDescription,
  validateDifficulty,
  validateSolution,
  validateTitle,
} from '../../shared/validation.ts';
import type { Api } from '../api/client.ts';
import { ApiRequestError } from '../api/client.ts';
import { musicFor } from '../audio/dsp.ts';
import { AudioManager } from '../audio/manager.ts';
import { playSimEvent } from '../audio/sim-sounds.ts';
import type { BoardController, BoardLoadOptions, BoardSelection, CreateBoard, RunState } from '../board/contract.ts';
import { blueprintSketchSvg, emblemSvg, wordmarkSvg } from './brand.ts';
import { animateOnce, button, clear, h, isTypingTarget, motionOk, setLabel, svgIcon } from './dom.ts';
import { createEditorPanel } from './editor.ts';
import { createFeed } from './feed.ts';
import { createLayoutFitter } from './layout.ts';
import { clearRate, creatorLabel, formatCount, formatSeconds, plural, userLabel } from './format.ts';
import { ICONS } from './icons.ts';
import { closeTopDialog, confirmDialog, createToaster, dialogOpen, openDialog, setDialogLayer, type DialogHandle } from './overlay.ts';
import { createPalette } from './palette.ts';
import { PART_ART } from './parts-art.ts';
import { KEYS, isRecord, readJson, removeKey, writeJson } from './storage.ts';
import { createThumbnail } from './thumbnail.ts';
import { createTour } from './tour.ts';
import { createDailyView, createLeaderboardView } from './views.ts';

export type AppDeps = {
  root: HTMLElement;
  api: Api;
  createBoard: CreateBoard;
};

type Tab = 'play' | 'build' | 'daily' | 'leaderboard';
type Mode = 'play' | 'build' | 'verify';

type EditorSession = {
  draftId: string | null;
  title: string;
  description: string;
  difficulty: Difficulty;
  blueprint: MachineBlueprint;
  remixedFrom: string | null;
  remixLabel: string | null;
  /** Changes not yet saved as a server draft. */
  dirty: boolean;
};

type Settings = { reducedMotion: boolean; snap: boolean; ghostPath: boolean };

const TABS: readonly { id: Tab; label: string; short: string; icon: string }[] = [
  { id: 'play', label: 'Play Challenge', short: 'Play', icon: ICONS.gamepad },
  { id: 'build', label: 'Build a Machine', short: 'Build', icon: ICONS.wrench },
  { id: 'daily', label: 'Daily Event', short: 'Daily', icon: ICONS.calendar },
  { id: 'leaderboard', label: 'Leaderboard', short: 'Ranks', icon: ICONS.trophy },
];

const FAIL_REASON: Record<Exclude<SimOutcome['result'], 'success'>, string> = {
  ball_lost: 'The ball rolled off the board.',
  timeout: 'Out of time — the run lasted the full 20 seconds.',
  stuck: 'The ball got stuck and stopped moving.',
};

const OFFLINE_ID = 'offline-practice';

function errMsg(err: unknown): string {
  if (err instanceof ApiRequestError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}

function loadSettings(): Settings {
  let reduced = false;
  try {
    reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    /* ignore */
  }
  const raw = readJson(KEYS.settings);
  const out: Settings = { reducedMotion: reduced, snap: true, ghostPath: true };
  if (isRecord(raw)) {
    if (typeof raw.reducedMotion === 'boolean') out.reducedMotion = raw.reducedMotion;
    if (typeof raw.snap === 'boolean') out.snap = raw.snap;
    if (typeof raw.ghostPath === 'boolean') out.ghostPath = raw.ghostPath;
  }
  return out;
}

function freshSession(): EditorSession {
  return {
    draftId: null,
    title: '',
    description: '',
    difficulty: 'easy',
    blueprint: blankBlueprint(),
    remixedFrom: null,
    remixLabel: null,
    dirty: false,
  };
}

function loadSession(): EditorSession {
  const raw = readJson(KEYS.editor);
  if (!isRecord(raw)) return freshSession();
  // The stored blueprint may be mid-edit (overlaps etc.), so only check shape.
  const bp = raw.blueprint;
  if (!isRecord(bp) || !Array.isArray(bp.components) || !isRecord(bp.inventory)) return freshSession();
  const parsed = validateBlueprint(bp);
  const base = freshSession();
  const blueprint: MachineBlueprint = parsed.ok ? parsed.value : base.blueprint;
  const diff = validateDifficulty(raw.difficulty);
  return {
    draftId: typeof raw.draftId === 'string' ? raw.draftId : null,
    title: typeof raw.title === 'string' ? raw.title.slice(0, LIMITS.titleMax) : '',
    description: typeof raw.description === 'string' ? raw.description.slice(0, LIMITS.descriptionMax) : '',
    difficulty: diff.ok ? diff.value : 'easy',
    blueprint,
    remixedFrom: typeof raw.remixedFrom === 'string' ? raw.remixedFrom : null,
    remixLabel: typeof raw.remixLabel === 'string' ? raw.remixLabel : null,
    dirty: raw.dirty === true,
  };
}

function offlineChallenge(): ChallengeDetail | null {
  const lvl = DAILY_POOL[0];
  if (!lvl) return null;
  return {
    id: OFFLINE_ID,
    kind: 'daily',
    title: lvl.title,
    description: lvl.description,
    difficulty: lvl.difficulty,
    creatorName: 'Rube Relay',
    createdAt: 0,
    featured: false,
    postId: null,
    remixedFrom: null,
    stats: { attempts: 0, clears: 0, players: 0, bestMs: null },
    blueprint: lvl.blueprint,
    viewer: { isCreator: false, canModerate: false, personalBestMs: null, cleared: false },
  };
}

export function startApp(deps: AppDeps): void {
  const { root, api } = deps;
  clear(root);
  root.classList.add('rr-app');

  const audio = new AudioManager();
  let settings = loadSettings();
  let boot: BootstrapResponse | null = null;
  let serverOffset = 0;
  let tab: Tab = 'play';
  let mode: Mode = 'play';
  let challenge: ChallengeDetail | null = null;
  let board: BoardController | null = null;
  let boardReady = false;
  let boardUnsubs: (() => void)[] = [];
  let pendingLoad: BoardLoadOptions | null = null;
  let runState: RunState = 'editing';
  let selection: BoardSelection = null;
  let parts: BlueprintComponent[] = [];
  let armed: PlaceableType | null = null;
  let canUndo = false;
  let canRedo = false;
  let fast = false;
  let editor: EditorSession = loadSession();
  let verifyBlueprint: MachineBlueprint | null = null;
  let headerLoading = true;
  let publishing = false;
  /** Player changed parts since the last run (drives the Run button's nudge glow). */
  let ranSinceEdit = true;
  let lastPicked: PlaceableType | null = null;
  let drawer: DialogHandle | null = null;
  let tourAutoTried = false;
  /** Set once the player arms, places or runs; suppresses the auto tour. */
  let playerStarted = false;
  let confettiTimer = 0;
  let countRaf = 0;

  // ---------------------------------------------------------------- shell
  const dialogLayer = h('div', { cls: 'rr-dialog-layer' });
  setDialogLayer(dialogLayer);
  const toast = createToaster(root, 'rr-toasts');
  const live = h('div', { cls: 'rr-sr', attrs: { 'aria-live': 'polite', role: 'status' } });
  const say = (msg: string) => {
    live.textContent = '';
    window.setTimeout(() => (live.textContent = msg), 30);
  };
  const click = () => audio.play('ui_click');

  // App bar
  const subLabel = h('span', { cls: 'rr-sub-name', text: 'Rube Relay' });
  const statMachines = h('span', { cls: 'rr-stat', attrs: { title: 'Published community machines' } });
  const statClears = h('span', { cls: 'rr-stat', attrs: { title: 'Verified clears of today’s daily challenge' } });
  const userChip = h('span', { cls: 'rr-user' });
  const soundBtn = button('Sound', { cls: 'rr-btn--icon rr-btn--bar', icon: ICONS.soundOn, iconOnly: true }, () => {
    audio.setMuted(!audio.muted);
    if (!audio.muted) audio.play('ui_click');
  });
  const helpBtn = button('How to play', { cls: 'rr-btn--icon rr-btn--bar', icon: ICONS.help, iconOnly: true }, () => openHelp());
  const settingsBtn = button('Settings', { cls: 'rr-btn--icon rr-btn--bar', icon: ICONS.settings, iconOnly: true }, () => openSettings());
  const renderSound = () => {
    soundBtn.replaceChildren(svgIcon(audio.muted ? ICONS.soundOff : ICONS.soundOn));
    soundBtn.setAttribute('aria-label', audio.muted ? 'Turn sound on' : 'Turn sound off');
    soundBtn.setAttribute('aria-pressed', String(!audio.muted));
    soundBtn.title = audio.muted ? 'Sound off' : 'Sound on';
  };
  audio.onChange(renderSound);
  renderSound();

  const appbar = h('header', { cls: 'rr-appbar' }, [
    h('div', { cls: 'rr-appbar-left' }, [
      svgIcon(emblemSvg(34), 'rr-appbar-emblem'),
      // Compact layouts drop the hero banner and show the wordmark here instead.
      svgIcon(wordmarkSvg(), 'rr-appbar-wordmark'),
      subLabel,
    ]),
    h('div', { cls: 'rr-appbar-right' }, [
      h('div', { cls: 'rr-stats' }, [statMachines, statClears]),
      helpBtn,
      soundBtn,
      settingsBtn,
      userChip,
    ]),
  ]);

  // Hero
  const hero = h('section', { cls: 'rr-hero', attrs: { 'aria-label': 'Rube Relay' } }, [
    svgIcon(blueprintSketchSvg(), 'rr-hero-sketch'),
    h('div', { cls: 'rr-hero-inner' }, [
      h('div', { cls: 'rr-hero-brand' }, [
        svgIcon(emblemSvg(120), 'rr-hero-emblem'),
        h('div', { cls: 'rr-hero-mark' }, [
          h('h1', { cls: 'rr-hero-h1' }, [svgIcon(wordmarkSvg(), 'rr-wordmark-wrap'), h('span', { cls: 'rr-sr', text: 'Rube Relay' })]),
          h('p', { cls: 'rr-ribbon', text: 'Build • Share • Solve' }),
        ]),
      ]),
      h('p', { cls: 'rr-hero-copy', text: 'A community Rube Goldberg game where your creations become other people’s challenges!' }),
    ]),
  ]);

  // Tabs
  const tabBtns = new Map<Tab, HTMLButtonElement>();
  const tabRow = h('nav', { cls: 'rr-tabs', attrs: { role: 'tablist', 'aria-label': 'Rube Relay sections' } });
  TABS.forEach((t, i) => {
    const b = h('button', {
      cls: 'rr-tab',
      attrs: {
        type: 'button',
        role: 'tab',
        id: `rr-tab-${t.id}`,
        'aria-controls': 'rr-workspace',
        'aria-selected': String(t.id === tab),
        tabindex: t.id === tab ? '0' : '-1',
        'aria-label': t.label,
        title: t.label,
      },
    }, [svgIcon(t.icon), h('span', { cls: 'rr-tab-full', text: t.label }), h('span', { cls: 'rr-tab-short', text: t.short, attrs: { 'aria-hidden': 'true' } })]);
    b.addEventListener('click', () => {
      click();
      void setTab(t.id);
    });
    b.addEventListener('keydown', (e) => {
      let j = -1;
      if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
      else if (e.key === 'ArrowLeft') j = (i + TABS.length - 1) % TABS.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = TABS.length - 1;
      if (j < 0) return;
      e.preventDefault();
      const next = TABS[j];
      if (next) {
        tabBtns.get(next.id)?.focus();
        void setTab(next.id);
      }
    });
    tabBtns.set(t.id, b);
    tabRow.append(b);
  });

  const banner = h('div', { cls: 'rr-banner', attrs: { role: 'alert' } });
  banner.hidden = true;
  // One-time chip over the board corner (portrait phones); tap or wait 6s to dismiss.
  const rotateHint = h('button', {
    cls: 'rr-rotate-chip',
    attrs: { type: 'button', 'aria-label': 'Tip: turn your phone sideways for a bigger board. Tap to dismiss.' },
  }, [h('span', { cls: 'rr-rotate-pill' }, [svgIcon(ICONS.phoneRotate), h('span', { text: 'Rotate for a bigger board' }), svgIcon(ICONS.close, 'rr-icon rr-rotate-x')])]);
  rotateHint.hidden = true;
  let rotateTimer = 0;
  const hideRotateHint = () => {
    window.clearTimeout(rotateTimer);
    if (rotateHint.hidden) return;
    rotateHint.classList.add('is-out');
    window.setTimeout(() => {
      rotateHint.hidden = true;
      rotateHint.classList.remove('is-out');
    }, motionOk() ? 220 : 0);
  };
  rotateHint.addEventListener('click', hideRotateHint);
  function maybeShowRotateHint() {
    if (readJson(KEYS.rotateHintDismissed) === true || readJson(KEYS.tutorialDone) !== true || tour.active()) return;
    let portraitPhone = false;
    try {
      portraitPhone = window.matchMedia('(max-width: 480px) and (orientation: portrait)').matches;
    } catch {
      /* ignore */
    }
    if (!portraitPhone) return;
    writeJson(KEYS.rotateHintDismissed, true);
    rotateHint.hidden = false;
    rotateTimer = window.setTimeout(hideRotateHint, 6000);
  }

  // Stage
  const stageBadge = svgIcon(ICONS.calendarBadge, 'rr-icon rr-badge-icon');
  const stageKind = h('span', { cls: 'rr-stage-kind' });
  const stageTitle = h('h2', { cls: 'rr-stage-title', attrs: { id: 'rr-stage-title' } });
  const stageMeta = h('div', { cls: 'rr-stage-meta' });
  const modBtn = button('Moderate', { cls: 'rr-btn--icon rr-btn--ghost rr-mod-btn', icon: ICONS.shield, iconOnly: true, title: 'Moderator tools' }, () => toggleModMenu());
  modBtn.setAttribute('aria-haspopup', 'menu');
  modBtn.setAttribute('aria-expanded', 'false');
  modBtn.hidden = true;
  const modMenu = h('div', { cls: 'rr-popover rr-mod-menu', attrs: { role: 'menu', 'aria-label': 'Moderator tools' } });
  modMenu.hidden = true;
  // Not the flame icon: its gradient id would be shadowed while this button is display:none.
  const communityBtn = button('Community', { cls: 'rr-btn--ghost rr-btn--sm rr-community-btn', icon: ICONS.users, ariaLabel: 'Community challenges', title: 'Community challenges' }, () => openCommunity());
  communityBtn.setAttribute('aria-haspopup', 'dialog');
  const stageHead = h('div', { cls: 'rr-stage-head' }, [
    h('div', { cls: 'rr-stage-tag' }, [stageBadge, stageKind]),
    stageTitle,
    stageMeta,
    h('div', { cls: 'rr-stage-actions' }, [communityBtn, h('div', { cls: 'rr-mod-wrap' }, [modBtn, modMenu])]),
  ]);
  const verifyBar = h('div', { cls: 'rr-verify-bar', attrs: { role: 'status' } }, [
    svgIcon(ICONS.shield),
    h('span', { text: 'Verification run — solve your own machine to publish it.' }),
    button('Back to editor', { cls: 'rr-btn--ghost rr-btn--sm', icon: ICONS.wrench }, () => backToEditor()),
  ]);
  verifyBar.hidden = true;

  // The board appends its own `.rr-board-host` here; the layout fitter sizes this frame.
  const boardHost = h('div', { cls: 'rr-board-frame' });
  const boardError = h('div', { cls: 'rr-board-error', attrs: { role: 'alert' } });
  boardError.hidden = true;
  const resultEl = h('div', { cls: 'rr-result' });
  resultEl.hidden = true;
  const boardWrap = h('div', {
    cls: 'rr-board-wrap',
    attrs: { tabindex: '0', role: 'region', 'aria-label': 'Machine board. Space runs or resets.', 'aria-describedby': 'rr-stage-title' },
  }, [boardHost, boardError]);
  boardHost.append(rotateHint);
  const boardToast = createToaster(boardHost, 'rr-board-toasts');

  const runBtn = button('Run', { cls: 'rr-btn--run', icon: ICONS.play }, () => runOrRestart());
  const resetBtn = button('Reset', { cls: 'rr-btn--slate', icon: ICONS.reset, ariaLabel: 'Reset', title: 'Reset the machine' }, () => doReset());
  const fastBtn = button('Fast', { cls: 'rr-btn--slate rr-toggle', icon: ICONS.fast, ariaLabel: 'Fast', title: 'Fast-forward the run' }, () => {
    fast = !fast;
    click();
    board?.setFast(fast);
    renderControls();
  });
  const undoBtn = button('Undo', { cls: 'rr-btn--tool', icon: ICONS.undo, iconOnly: true, title: 'Undo (Ctrl+Z)' }, () => board?.undo());
  const redoBtn = button('Redo', { cls: 'rr-btn--tool', icon: ICONS.redo, iconOnly: true, title: 'Redo (Ctrl+Shift+Z)' }, () => board?.redo());
  const snapBtn = button('Grid snap', { cls: 'rr-btn--tool rr-toggle', icon: ICONS.grid, iconOnly: true, title: 'Grid snap' }, () => {
    settings = { ...settings, snap: !settings.snap };
    writeJson(KEYS.settings, settings);
    board?.setSnap(settings.snap);
    renderControls();
  });
  const rotLBtn = button('Rotate left', { cls: 'rr-btn--tool', icon: ICONS.rotateLeft, iconOnly: true, title: 'Rotate left (Shift+R)' }, () => board?.rotateSelected(-1));
  const rotRBtn = button('Rotate right', { cls: 'rr-btn--tool', icon: ICONS.rotateRight, iconOnly: true, title: 'Rotate right (R)' }, () => board?.rotateSelected(1));
  const flipBtn = button('Flip direction', { cls: 'rr-btn--tool', icon: ICONS.flip, iconOnly: true, title: 'Flip direction / mode (F)' }, () => board?.flipSelected());
  const longerBtn = button('Longer', { cls: 'rr-btn--tool', icon: ICONS.longer, iconOnly: true, title: 'Make longer' }, () => board?.resizeSelected(20));
  const shorterBtn = button('Shorter', { cls: 'rr-btn--tool', icon: ICONS.shorter, iconOnly: true, title: 'Make shorter' }, () => board?.resizeSelected(-20));
  const deleteBtn = button('Delete part', { cls: 'rr-btn--tool rr-btn--danger-soft', icon: ICONS.trash, iconOnly: true, title: 'Delete (Del)' }, () => board?.deleteSelected());
  const selLabel = h('span', { cls: 'rr-sel-label' });
  const selTools = h('div', { cls: 'rr-sel-tools', attrs: { role: 'group', 'aria-label': 'Selected part tools' } }, [
    selLabel,
    rotLBtn,
    rotRBtn,
    flipBtn,
    shorterBtn,
    longerBtn,
    deleteBtn,
  ]);
  const historyTools = h('div', { cls: 'rr-hist-tools', attrs: { role: 'group', 'aria-label': 'Edit history' } }, [undoBtn, redoBtn, snapBtn]);
  const budgetEl = h('span', { cls: 'rr-budget' });
  const solveEl = h('span', { cls: 'rr-solve' });
  const controls = h('div', { cls: 'rr-controls' }, [
    h('div', { cls: 'rr-controls-row' }, [h('div', { cls: 'rr-run-group' }, [runBtn, resetBtn, fastBtn]), historyTools]),
    h('div', { cls: 'rr-controls-end' }, [budgetEl, solveEl]),
  ]);
  // Floating toolbar over the board while a part is selected.
  boardHost.append(selTools);

  const stage = h('section', { cls: 'rr-stage rr-panel', attrs: { 'aria-labelledby': 'rr-stage-title' } }, [
    stageHead,
    verifyBar,
    boardWrap,
    controls,
    resultEl,
  ]);

  // Views
  const dailyView = createDailyView({
    api,
    onPlay: () => {
      if (boot) {
        challenge = boot.daily.challenge;
        void setTab('play', { reload: true });
      }
    },
    onRefresh: () => runBootstrap(),
  });
  const lbView = createLeaderboardView(api);
  dailyView.el.hidden = true;
  lbView.el.hidden = true;
  const stack = h('div', { cls: 'rr-stack' }, [stage, dailyView.el, lbView.el]);

  // Rail
  const feed = createFeed({
    api,
    onOpen: (id) => {
      click();
      drawer?.close();
      void openChallenge(id);
    },
    onBuild: () => void setTab('build'),
  });
  const editorPanel = createEditorPanel({
    onChange: () => {
      syncEditorMeta();
      markDirty();
      renderHeader();
    },
    onNew: () => void newMachine(),
    onSave: () => void saveDraft(),
    onDrafts: () => openDrafts(),
    onTestRun: () => runOrRestart(),
    onPublish: () => startVerify(),
  });
  editorPanel.el.hidden = true;
  const rail = h('aside', { cls: 'rr-rail', attrs: { 'aria-label': 'Community and editor' } }, [feed.el, editorPanel.el]);

  // Dock
  const palette = createPalette({
    onArm: (type) => {
      if (!board) return;
      armed = type;
      if (type) lastPicked = type;
      board.setArmedPart(type);
      if (type) {
      playerStarted = true;
      audio.play('part_pickup');
    }
      renderPalette();
      if (type) say(`${CATALOG[type].label} selected. Tap or click the grid to place it.`);
      tour.notify({ type: 'arm', part: type });
    },
    onDrag: (type, ev) => {
      if (!board) return;
      lastPicked = type;
      tour.notify({ type: 'arm', part: type });
      audio.play('part_pickup');
      board.beginPaletteDrag(type, ev);
    },
    onBall: () => selectBall(),
  });

  const workspace = h('main', { cls: 'rr-workspace', attrs: { id: 'rr-workspace', role: 'tabpanel', 'aria-labelledby': 'rr-tab-play' } }, [
    stack,
    rail,
    palette.el,
  ]);

  const tourHost = h('div', { cls: 'rr-tour-host' });
  root.append(appbar, hero, tabRow, banner, workspace, live, tourHost, dialogLayer);

  const fitter = createLayoutFitter({
    root,
    workspace,
    stage,
    frame: boardHost,
    dock: palette.el,
    chrome: () => [stageHead, verifyBar, controls],
    onChange: () => {
      if (drawer && fitter.isFit()) drawer.close();
    },
  });

  const tour = createTour({
    host: tourHost,
    touch: () => {
      try {
        return window.matchMedia('(pointer: coarse)').matches;
      } catch {
        return false;
      }
    },
    partsCount: () => parts.length,
    onRun: () => runOrRestart(),
    onFinish: () => {
      writeJson(KEYS.tutorialDone, true);
      say('Tour closed.');
    },
    targets: {
      board: () => boardWrap,
      firstTile: () => {
        const t = palette.firstAvailable();
        const el = t ? palette.tileFor(t) : null;
        return t && el ? { el, label: CATALOG[t].label.toLowerCase() } : null;
      },
      selTools: () => (selTools.hidden ? null : selTools),
      controls: () => historyTools,
      run: () => runBtn,
      reset: () => resetBtn,
    },
  });

  function maybeStartTour() {
    if (tourAutoTried || readJson(KEYS.tutorialDone) === true) return;
    // A player who already armed a part, placed one or pressed Run doesn't need
    // the first-visit tour popping up mid-game (slow bootstrap on mobile).
    if (playerStarted || runState !== 'editing') {
      tourAutoTried = true;
      return;
    }
    if (!boot || !boardReady || tab !== 'play' || mode !== 'play' || dialogOpen() || !resultEl.hidden || !challenge) return;
    tourAutoTried = true;
    tour.start();
  }

  // ---------------------------------------------------------------- board
  function startBoard() {
    boardError.hidden = true;
    for (const u of boardUnsubs) u();
    boardUnsubs = [];
    if (board) {
      try {
        board.destroy();
      } catch {
        /* ignore */
      }
    }
    board = null;
    boardReady = false;
    // Keep our overlays (toasts, selection toolbar, tip chip); drop any old board host.
    for (const old of boardHost.querySelectorAll(':scope > .rr-board-host')) old.remove();
    try {
      const b = deps.createBoard(boardHost);
      board = b;
      boardUnsubs = [
        b.on('ready', () => {
          boardReady = true;
          b.setSnap(settings.snap);
          b.setReducedMotion(settings.reducedMotion);
          b.setGhostPath(settings.ghostPath);
          b.setFast(fast);
          if (pendingLoad) safeLoad(pendingLoad);
          window.setTimeout(() => maybeStartTour(), 150);
        }),
        b.on('selectionChanged', (s) => {
          selection = s;
          if (s) audio.play('part_pickup', 0.6);
          renderControls();
        }),
        b.on('partsChanged', ({ parts: p }) => onPartsChanged(p)),
        b.on('runStateChanged', ({ state }) => {
          runState = state;
          if (state === 'running') ranSinceEdit = true;
          if (state !== 'running') audio.stopAllLoops();
          if (state === 'editing') audio.stopRunCues();
          if (state === 'editing' || state === 'running') hideResult();
          renderControls();
          renderPalette();
          tour.notify({ type: 'run', state });
        }),
        b.on('runFinished', ({ outcome, solution }) => onRunFinished(outcome, solution)),
        b.on('simEvent', (ev) => playSimEvent(audio, ev)),
        b.on('ballMotion', ({ speed, rolling }) => audio.setRolling(speed, rolling)),
        b.on('placementRejected', ({ reason }) => {
          boardToast.show(reason, 'warning');
          say(reason);
          palette.shake(armed ?? lastPicked);
        }),
        b.on('historyChanged', (hs) => {
          canUndo = hs.canUndo;
          canRedo = hs.canRedo;
          renderControls();
        }),
        b.on('status', ({ message }) => say(message)),
        b.on('armedChanged', ({ type }) => {
          armed = type;
          if (type) lastPicked = type;
          renderPalette();
          tour.notify({ type: 'arm', part: type });
        }),
      ];
      // Fallback in case 'ready' fired before we subscribed.
      window.setTimeout(() => {
        if (!boardReady && board === b && pendingLoad) {
          boardReady = true;
          safeLoad(pendingLoad);
          maybeStartTour();
        }
      }, 2500);
    } catch (err) {
      board = null;
      showBoardError(errMsg(err));
    }
    renderControls();
  }

  function showBoardError(detail: string) {
    clear(boardError);
    boardError.hidden = false;
    boardError.append(
      svgIcon(ICONS.wrenchBadge, 'rr-icon rr-empty-icon'),
      h('p', { cls: 'rr-board-error-title', text: 'The machine board couldn’t start' }),
      h('p', { cls: 'rr-muted rr-small', text: detail }),
      button('Retry', { cls: 'rr-btn--primary', icon: ICONS.reset }, () => {
        startBoard();
        if (pendingLoad && board) safeLoad(pendingLoad);
      })
    );
  }

  function safeLoad(opts: BoardLoadOptions) {
    if (!board) return;
    try {
      board.load(opts);
      board.setSnap(settings.snap);
      board.setFast(fast);
    } catch (err) {
      showBoardError(errMsg(err));
    }
  }

  function loadBoard(opts: BoardLoadOptions) {
    pendingLoad = opts;
    hideResult();
    selection = null;
    armed = null;
    canUndo = false;
    canRedo = false;
    runState = 'editing';
    ranSinceEdit = true;
    parts = opts.mode === 'build' ? opts.blueprint.components.map((c) => c) : (opts.solution?.parts ?? []);
    if (board && boardReady) safeLoad(opts);
    renderAll();
    // The verify bar may have appeared / gone: re-measure the stage.
    fitter.refresh();
  }

  function onPartsChanged(p: BlueprintComponent[]) {
    const before = parts.length;
    if (runState === 'editing') ranSinceEdit = false;
    parts = p;
    tour.notify({ type: 'parts', count: p.length });
    if (p.length > before) {
      if (mode === 'play') playerStarted = true;
      audio.play('part_place');
    }
    else if (p.length < before) audio.play('part_remove');
    if (mode === 'play' && challenge) {
      writeJson(KEYS.solution(challenge.id), { parts: p });
    } else if (mode === 'build') {
      const same = JSON.stringify(editor.blueprint.components) === JSON.stringify(p);
      if (!same) {
        editor = { ...editor, blueprint: { ...editor.blueprint, components: p.map((c) => c) } };
        markDirty();
      }
    }
    renderPalette();
    renderControls();
    if (mode === 'build') renderHeader();
  }

  function runOrRestart() {
    if (!board) return;
    playerStarted = true;
    if (runState === 'running') return;
    if (runState === 'finished') board.reset();
    hideResult();
    armed = null;
    board.setArmedPart(null);
    audio.play('run_start');
    board.run();
    say(mode === 'build' ? 'Test run started.' : 'Run started.');
  }

  function doReset() {
    if (!board) return;
    click();
    board.reset();
    hideResult();
    audio.stopAllLoops();
    audio.stopRunCues();
  }

  /** One soundtrack per screen; AudioManager crossfades and ignores repeats. */
  function syncMusic() {
    audio.setMusic(musicFor({ tab, challengeKind: challenge ? challenge.kind : null }));
  }

  function selectBall() {
    if (!board) return;
    board.select(board.getBlueprint().startComponentId);
    if (selection?.type !== 'ball') {
      boardToast.show('Drag the ball on the board to move the start point.', 'info');
    }
  }

  // ---------------------------------------------------------------- rendering
  function renderAll() {
    renderHeader();
    renderControls();
    renderPalette();
  }

  function renderAppbar() {
    if (!boot) {
      statMachines.hidden = true;
      statClears.hidden = true;
      userChip.replaceChildren(svgIcon(ICONS.user), h('span', { text: '…' }));
      return;
    }
    subLabel.textContent = `r/${boot.subredditName}`;
    statMachines.hidden = false;
    statClears.hidden = false;
    statMachines.replaceChildren(svgIcon(ICONS.star), h('span', { text: plural(boot.community.publishedCount, 'machine') }));
    statClears.replaceChildren(h('span', { cls: 'rr-dot' }), h('span', { text: `${formatCount(boot.community.dailyClears)} ${boot.community.dailyClears === 1 ? 'clear' : 'clears'} today` }));
    userChip.replaceChildren(svgIcon(ICONS.user), h('span', { text: boot.username ? userLabel(boot.username) : 'Logged out' }));
  }

  function renderHeader() {
    stageHead.classList.toggle('is-loading', headerLoading && mode === 'play');
    modBtn.hidden = true;
    clear(stageMeta);
    if (mode === 'build' || mode === 'verify') {
      stageBadge.replaceChildren(svgIcon(ICONS.wrenchBadge, 'rr-icon'));
      stageKind.textContent = mode === 'verify' ? 'Verification' : 'Building';
      stageTitle.textContent = editor.title.trim() || 'Untitled machine';
      stageMeta.append(
        h('span', {
          text:
            mode === 'verify'
              ? `Budget: ${inventoryTotal(verifyBlueprint?.inventory ?? {})} solver parts`
              : `${editor.blueprint.components.length} / ${LIMITS.maxComponents} parts`,
        })
      );
      verifyBar.hidden = mode !== 'verify';
      return;
    }
    verifyBar.hidden = true;
    if (!challenge) {
      stageBadge.replaceChildren(svgIcon(ICONS.calendarBadge, 'rr-icon'));
      stageKind.textContent = 'Today’s Challenge';
      stageTitle.textContent = 'Loading today’s machine…';
      return;
    }
    const c = challenge;
    stageBadge.replaceChildren(
      svgIcon(c.kind === 'daily' ? ICONS.calendarBadge : c.kind === 'sample' ? ICONS.puzzleBadge : ICONS.wrenchBadge, 'rr-icon')
    );
    stageKind.textContent =
      c.id === OFFLINE_ID
        ? 'Offline practice'
        : c.kind === 'daily'
          ? 'Today’s Challenge'
          : c.kind === 'sample'
            ? 'Sample Challenge'
            : 'Community Challenge';
    stageTitle.textContent = c.title;
    stageTitle.title = c.title;
    if (c.id === OFFLINE_ID) {
      stageMeta.append(h('span', { text: 'Results aren’t recorded offline' }));
    } else {
      stageMeta.append(
        svgIcon(ICONS.user, 'rr-icon rr-meta-icon'),
        h('span', { cls: 'rr-meta-by', text: `By ${creatorLabel(c)}` }),
        h('span', { cls: 'rr-meta-sep', text: '•' }),
        h('span', { text: `${formatCount(c.stats.attempts)} ${c.stats.attempts === 1 ? 'play' : 'plays'}` })
      );
      if (c.viewer.cleared) stageMeta.append(h('span', { cls: 'rr-chip rr-chip--cleared', text: c.viewer.personalBestMs !== null ? `Best ${formatSeconds(c.viewer.personalBestMs)}` : 'Cleared' }));
      modBtn.hidden = !c.viewer.canModerate;
    }
  }

  function renderControls() {
    const has = board !== null;
    const running = runState === 'running';
    setLabel(runBtn, mode === 'build' ? 'Test Run' : 'Run');
    runBtn.disabled = !has || running;
    runBtn.classList.toggle('is-ready', mode !== 'build' && parts.length > 0 && runState === 'editing' && !ranSinceEdit);
    runBtn.setAttribute('aria-label', mode === 'build' ? 'Test run the machine' : 'Run the machine');
    resetBtn.disabled = !has;
    fastBtn.disabled = !has;
    fastBtn.setAttribute('aria-pressed', String(fast));
    fastBtn.classList.toggle('is-on', fast);
    snapBtn.setAttribute('aria-pressed', String(settings.snap));
    snapBtn.classList.toggle('is-on', settings.snap);
    undoBtn.disabled = !has || !canUndo || running;
    redoBtn.disabled = !has || !canRedo || running;
    const sel = selection;
    const showSel = sel !== null && !sel.locked && runState === 'editing';
    selTools.hidden = !showSel;
    if (sel && showSel) {
      selLabel.textContent = CATALOG[sel.type].label;
      const hasLen = CATALOG[sel.type].length !== undefined;
      longerBtn.hidden = !hasLen;
      shorterBtn.hidden = !hasLen;
      flipBtn.hidden = !(sel.type === 'conveyor' || sel.type === 'gear' || sel.type === 'magnet');
      const fixed = sel.type === 'ball' || sel.type === 'basket';
      deleteBtn.disabled = fixed;
      deleteBtn.title = fixed ? 'The ball and basket can be moved but not deleted' : 'Delete (Del)';
      rotLBtn.disabled = sel.type === 'ball';
      rotRBtn.disabled = sel.type === 'ball';
    }
    // Budget + solve rate
    if (mode === 'build') {
      budgetEl.textContent = `Parts ${editor.blueprint.components.length} / ${LIMITS.maxComponents}`;
      solveEl.replaceChildren();
      solveEl.hidden = true;
    } else {
      const bp = mode === 'verify' ? verifyBlueprint : challenge?.blueprint;
      const total = bp ? inventoryTotal(bp.inventory) : 0;
      const used = parts.length;
      budgetEl.textContent = bp ? `Parts left ${Math.max(0, total - used)} / ${total}` : '';
      solveEl.hidden = mode === 'verify' || !challenge || challenge.id === OFFLINE_ID;
      if (challenge && !solveEl.hidden) {
        const rate = clearRate(challenge.stats);
        const full = rate === null ? 'No attempts yet — be the first' : `Cleared in ${rate}% of attempts`;
        solveEl.title = full;
        solveEl.replaceChildren(
          svgIcon(ICONS.users),
          h('span', { cls: 'rr-solve-full', text: full }),
          h('span', { cls: 'rr-solve-short', text: rate === null ? 'No attempts yet' : `${rate}% clear`, attrs: { 'aria-hidden': 'true' } })
        );
      }
    }
  }

  function placedCounts(): Partial<Record<PlaceableType, number>> {
    const counts = countByType(parts);
    const out: Partial<Record<PlaceableType, number>> = {};
    for (const [k, v] of Object.entries(counts)) if (isPlaceableType(k) && v) out[k] = v;
    return out;
  }

  function renderPalette() {
    const inventory = mode === 'verify' ? (verifyBlueprint?.inventory ?? {}) : mode === 'play' ? (challenge?.blueprint.inventory ?? {}) : {};
    palette.update({
      mode: mode === 'build' ? 'build' : 'play',
      inventory,
      placed: mode === 'build' ? {} : placedCounts(),
      armed,
      locked: runState !== 'editing' || !board,
    });
  }

  // ---------------------------------------------------------------- result overlay
  function hideResult() {
    resultEl.hidden = true;
    window.clearTimeout(confettiTimer);
    window.cancelAnimationFrame(countRaf);
    clear(resultEl);
  }

  /** ~30 DOM confetti bits; removed after 1.5s. */
  function confetti() {
    if (!motionOk()) return;
    const colors = ['#ffd34d', '#48e4d2', '#f0444d', '#44d878', '#ffa928', '#7fb0ff'];
    const box = h('div', { cls: 'rr-confetti', attrs: { 'aria-hidden': 'true' } });
    for (let i = 0; i < 30; i++) {
      const bit = h('i');
      const angle = (Math.PI * 2 * i) / 30 + Math.random() * 0.4;
      const dist = 90 + Math.random() * 140;
      bit.style.setProperty('--x', `${Math.round(Math.cos(angle) * dist)}px`);
      bit.style.setProperty('--y', `${Math.round(Math.sin(angle) * dist * 0.7 - 40)}px`);
      bit.style.setProperty('--r', `${Math.round(Math.random() * 720 - 360)}deg`);
      bit.style.setProperty('--d', `${Math.round(Math.random() * 120)}ms`);
      bit.style.background = colors[i % colors.length] ?? '#ffd34d';
      box.append(bit);
    }
    resultEl.append(box);
    confettiTimer = window.setTimeout(() => box.remove(), 1500);
  }

  /** Counts the time up from 0 to the final value (final text is exact). */
  function countUp(el: HTMLElement, ms: number) {
    const final = formatSeconds(ms);
    el.setAttribute('aria-label', final);
    if (!motionOk()) return;
    const start = performance.now();
    const dur = 650;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / dur);
      el.textContent = k >= 1 ? final : formatSeconds(ms * (1 - Math.pow(1 - k, 3)));
      if (k < 1) countRaf = window.requestAnimationFrame(step);
    };
    el.textContent = formatSeconds(0);
    countRaf = window.requestAnimationFrame(step);
  }

  function onRunFinished(outcome: SimOutcome, solution: Solution) {
    audio.stopAllLoops();
    audio.stopRunCues(0.3);
    const ok = outcome.result === 'success';
    audio.duckMusic(ok ? 1800 : 1400);
    audio.play(ok ? 'target_success' : 'run_fail');
    if (mode === 'build') {
      boardToast.show(
        ok ? `Test run: the ball reached the basket in ${formatSeconds(outcome.elapsedMs)}.` : `Test run: ${FAIL_REASON[outcome.result === 'success' ? 'stuck' : outcome.result]}`,
        ok ? 'success' : 'warning'
      );
      say(ok ? 'Test run reached the basket.' : 'Test run did not reach the basket.');
      return;
    }
    if (mode === 'verify') {
      if (ok && verifyBlueprint) {
        showResultCard(true, 'Verified! Publishing your machine…', [h('p', { text: `Solved in ${formatSeconds(outcome.elapsedMs)} with ${solution.parts.length} part${solution.parts.length === 1 ? '' : 's'}.` })], []);
        void publish(verifyBlueprint, solution);
      } else {
        const reason = outcome.result === 'success' ? '' : FAIL_REASON[outcome.result];
        showResultCard(false, 'Not solved yet', [h('p', { text: `${reason} Adjust your parts and try again — you must solve your machine to publish it.` })], [
          button('Try again', { cls: 'rr-btn--primary', icon: ICONS.reset }, () => doReset()),
          button('Back to editor', { cls: 'rr-btn--ghost', icon: ICONS.wrench }, () => backToEditor()),
        ]);
      }
      return;
    }
    const c = challenge;
    if (!c) return;
    const serverLine = h('p', { cls: 'rr-result-server', attrs: { 'aria-live': 'polite' } });
    const actions = [
      button('Try again', { cls: ok ? 'rr-btn--ghost' : 'rr-btn--primary', icon: ICONS.reset }, () => doReset()),
      button('Next challenge', { cls: ok ? 'rr-btn--primary' : 'rr-btn--ghost', icon: ICONS.arrowRight }, () => nextChallenge()),
      button('Remix this machine', { cls: 'rr-btn--ghost', icon: ICONS.remix }, () => void remix()),
    ];
    if (ok) {
      const t = formatSeconds(outcome.elapsedMs);
      const timeEl = h('p', { cls: 'rr-result-time', text: t });
      showResultCard(true, 'Machine complete!', [
        timeEl,
        h('p', { cls: 'rr-muted', text: `Parts used: ${solution.parts.length} of ${inventoryTotal(c.blueprint.inventory)}` }),
        serverLine,
      ], actions);
      countUp(timeEl, outcome.elapsedMs);
      say(`Machine complete in ${(outcome.elapsedMs / 1000).toFixed(2)} seconds.`);
    } else {
      const reason = FAIL_REASON[outcome.result === 'success' ? 'stuck' : outcome.result];
      showResultCard(false, 'So close!', [h('p', { text: `${reason} Tweak your parts and run it again.` }), serverLine], actions);
      say(`Run ended. ${reason}`);
    }
    if (c.id === OFFLINE_ID) {
      serverLine.textContent = 'Offline practice — this result isn’t recorded.';
      return;
    }
    if (boot && !boot.username) {
      serverLine.textContent = 'You’re logged out, so this result couldn’t be recorded.';
      return;
    }
    serverLine.textContent = ok ? 'Verifying with the server…' : 'Recording attempt…';
    serverLine.classList.add('is-pending');
    api
      .submitAttempt(c.id, { solution, clientResult: outcome.result, clientElapsedMs: outcome.elapsedMs })
      .then((res) => {
        serverLine.classList.remove('is-pending');
        if (challenge && challenge.id === c.id) {
          const stats: ChallengeStats = res.stats;
          challenge = {
            ...challenge,
            stats,
            viewer: {
              ...challenge.viewer,
              personalBestMs: res.personalBestMs,
              cleared: challenge.viewer.cleared || res.result === 'success',
            },
          };
          if (boot && boot.daily.challenge.id === c.id) {
            boot = { ...boot, daily: { ...boot.daily, challenge }, community: { ...boot.community, dailyClears: stats.clears } };
            renderAppbar();
          }
          renderHeader();
          renderControls();
        }
        if (res.result === 'success') {
          const bits = [`Verified: ${formatSeconds(res.elapsedMs ?? outcome.elapsedMs)}`];
          if (res.newPersonalBest) bits.push('New personal best!');
          else if (res.personalBestMs !== null) bits.push(`Your best: ${formatSeconds(res.personalBestMs)}`);
          if (res.rank !== null) bits.push(`Rank #${res.rank}`);
          serverLine.textContent = bits.join(' · ');
          serverLine.classList.add('is-ok');
        } else if (res.mismatch && ok) {
          serverLine.textContent =
            'Hmm — the server’s replay of your machine didn’t reach the basket, so this clear wasn’t recorded. Try nudging your parts and run it again.';
          serverLine.classList.add('is-warn');
        } else {
          serverLine.textContent = `Attempt recorded. ${plural(res.stats.attempts, 'attempt')} so far.`;
        }
      })
      .catch((err: unknown) => {
        serverLine.classList.remove('is-pending');
        serverLine.classList.add('is-warn');
        serverLine.textContent = `This result couldn’t be recorded: ${errMsg(err)}`;
      });
  }

  function showResultCard(ok: boolean, title: string, body: HTMLElement[], actions: HTMLButtonElement[]) {
    clear(resultEl);
    resultEl.hidden = false;
    resultEl.className = `rr-result rr-result--${ok ? 'success' : 'fail'}${settings.reducedMotion ? ' no-motion' : ''}`;
    const close = button('Close result', { cls: 'rr-btn--icon rr-btn--ghost rr-result-close', icon: ICONS.close, iconOnly: true }, () => hideResult());
    resultEl.append(
      h('div', { cls: 'rr-result-card', attrs: { role: 'group', 'aria-label': title } }, [
        close,
        h('div', { cls: 'rr-result-icon' }, [svgIcon(ok ? ICONS.check : ICONS.reset)]),
        h('h3', { cls: 'rr-result-title', text: title }),
        ...body,
        actions.length ? h('div', { cls: 'rr-result-actions' }, actions) : null,
      ])
    );
    if (ok) confetti();
    (actions[0] ?? close).focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- play flow
  function restoreSolution(c: ChallengeDetail): Solution | null {
    const raw = readJson(KEYS.solution(c.id));
    if (raw === null) return null;
    const res = validateSolution(raw, c.blueprint);
    if (!res.ok) {
      removeKey(KEYS.solution(c.id));
      return null;
    }
    return res.value;
  }

  function loadPlay(c: ChallengeDetail) {
    challenge = c;
    mode = 'play';
    verifyBlueprint = null;
    headerLoading = false;
    feed.setActive(c.id);
    loadBoard({ mode: 'play', blueprint: c.blueprint, solution: restoreSolution(c) });
    syncMusic();
  }

  async function openChallenge(id: string) {
    if (tab === 'build' && !(await confirmLeaveBuild())) return;
    headerLoading = true;
    try {
      const res = await api.challenge(id);
      challenge = res.challenge;
      await setTab('play', { reload: true, skipConfirm: true });
    } catch (err) {
      toast.show(`Couldn’t open that challenge: ${errMsg(err)}`, 'error');
    } finally {
      headerLoading = false;
      renderHeader();
    }
  }

  function nextChallenge() {
    const items = feed.items().filter((i) => i.id !== challenge?.id);
    const next = items[0];
    if (!next) {
      toast.show('No other challenges yet — build one for the community!', 'info');
      return;
    }
    const all = feed.items();
    const idx = all.findIndex((i) => i.id === challenge?.id);
    const pick = idx >= 0 ? (all[(idx + 1) % all.length] ?? next) : next;
    void openChallenge(pick.id === challenge?.id ? next.id : pick.id);
  }

  // ---------------------------------------------------------------- tabs
  async function confirmLeaveBuild(): Promise<boolean> {
    if (!editor.dirty) return true;
    return confirmDialog({
      title: 'Leave the editor?',
      message: 'Your machine isn’t saved as a draft yet. It stays on this device, but save a draft to keep it in your account.',
      confirmLabel: 'Leave editor',
      cancelLabel: 'Keep editing',
    });
  }

  async function setTab(next: Tab, opts: { reload?: boolean; skipConfirm?: boolean } = {}) {
    if (next === tab && !opts.reload) return;
    if (tab === 'build' && next !== 'build' && !opts.skipConfirm && !(await confirmLeaveBuild())) {
      tabBtns.get('build')?.focus();
      return;
    }
    palette.closeMore();
    closeModMenu();
    const prev = tab;
    tab = next;
    for (const [id, b] of tabBtns) {
      b.setAttribute('aria-selected', String(id === next));
      b.tabIndex = id === next ? 0 : -1;
    }
    workspace.setAttribute('aria-labelledby', `rr-tab-${next}`);
    root.dataset.tab = next;
    const showStage = next === 'play' || next === 'build';
    stage.classList.toggle('is-covered', !showStage);
    dailyView.el.hidden = next !== 'daily';
    lbView.el.hidden = next !== 'leaderboard';
    palette.el.hidden = !showStage;
    feed.el.hidden = next === 'build';
    editorPanel.el.hidden = next !== 'build';
    if (next !== 'daily') dailyView.stop();
    if (next === 'daily') {
      if (boot) dailyView.render(boot, serverOffset);
      dailyView.show();
    }
    if (next === 'leaderboard') lbView.show();
    if (next === 'play') {
      if (board && runState === 'running') board.reset();
      if (mode !== 'play' || opts.reload) {
        if (challenge) loadPlay(challenge);
        else renderAll();
      }
    }
    if (next === 'build' && prev !== 'build') {
      if (mode !== 'build' && mode !== 'verify') enterBuild();
    }
    communityBtn.hidden = next !== 'play';
    tour.setSuspended(next !== 'play');
    syncMusic();
    fitter.refresh();
    if (prev !== next) {
      const shown = next === 'daily' ? dailyView.el : next === 'leaderboard' ? lbView.el : stage;
      const frames = [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }];
      animateOnce(shown, frames, { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)' });
      if ((prev === 'build') !== (next === 'build')) animateOnce(rail, frames, { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
  }

  // ---------------------------------------------------------------- build flow
  function persistSession() {
    writeJson(KEYS.editor, editor);
  }

  function markDirty() {
    editor = { ...editor, dirty: true };
    persistSession();
    editorPanel.setStatus('Unsaved changes · autosaved on this device', 'unsaved');
    editorPanel.setComponentCount(editor.blueprint.components.length);
  }

  function syncEditorMeta() {
    const m = editorPanel.getMeta();
    editor = {
      ...editor,
      title: m.title,
      description: m.description,
      difficulty: m.difficulty,
      blueprint: { ...editor.blueprint, inventory: m.inventory },
    };
  }

  function enterBuild() {
    mode = 'build';
    verifyBlueprint = null;
    editorPanel.setMeta({
      title: editor.title,
      description: editor.description,
      difficulty: editor.difficulty,
      inventory: editor.blueprint.inventory,
    });
    editorPanel.setRemixNote(editor.remixLabel);
    editorPanel.setComponentCount(editor.blueprint.components.length);
    editorPanel.setStatus(
      editor.dirty ? 'Unsaved changes · autosaved on this device' : editor.draftId ? 'Saved to drafts' : 'New machine',
      editor.dirty ? 'unsaved' : editor.draftId ? 'saved' : 'local'
    );
    loadBoard({ mode: 'build', blueprint: deepCloneBlueprint(editor.blueprint) });
  }

  function currentBuildBlueprint(): MachineBlueprint {
    syncEditorMeta();
    let bp = editor.blueprint;
    if (board && mode === 'build') {
      try {
        const live = board.getBlueprint();
        bp = { ...live, inventory: { ...editor.blueprint.inventory } };
      } catch {
        /* use last known */
      }
    }
    editor = { ...editor, blueprint: bp };
    return bp;
  }

  async function newMachine() {
    if (editor.dirty) {
      const ok = await confirmDialog({
        title: 'Start a new machine?',
        message: 'Your current machine has unsaved changes that will be discarded.',
        confirmLabel: 'Discard & start new',
        danger: true,
      });
      if (!ok) return;
    }
    editor = freshSession();
    persistSession();
    if (tab === 'build') enterBuild();
  }

  async function saveDraft() {
    const bp = currentBuildBlueprint();
    editorPanel.setBusy(true);
    editorPanel.setStatus('Saving…', 'saving');
    try {
      const res = await api.saveDraft({
        ...(editor.draftId ? { id: editor.draftId } : {}),
        title: editor.title.trim() || 'Untitled machine',
        description: editor.description,
        difficulty: editor.difficulty,
        blueprint: bp,
        remixedFrom: editor.remixedFrom,
      });
      editor = { ...editor, draftId: res.draft.id, dirty: false };
      persistSession();
      editorPanel.setStatus('Saved to drafts', 'saved');
      toast.show('Draft saved.', 'success');
      audio.play('part_place');
    } catch (err) {
      editorPanel.setStatus('Not saved · kept on this device', 'error');
      toast.show(`Couldn’t save the draft: ${errMsg(err)}`, 'error');
    } finally {
      editorPanel.setBusy(false);
    }
  }

  function openDrafts() {
    const list = h('div', { cls: 'rr-drafts' }, [h('p', { cls: 'rr-muted', text: 'Loading your drafts…' })]);
    const dlg = openDialog({ title: 'My drafts', body: [list], wide: true });
    const render = (drafts: { id: string; title: string; updatedAt: number; blueprint: MachineBlueprint; description: string; difficulty: Difficulty; remixedFrom: string | null }[]) => {
      clear(list);
      if (!drafts.length) {
        list.append(h('div', { cls: 'rr-empty' }, [h('p', { text: 'No drafts yet. Use “Save draft” to keep a machine for later.' })]));
        return;
      }
      for (const d of drafts) {
        const load = button('Load', { cls: 'rr-btn--primary rr-btn--sm' }, () => {
          void (async () => {
            if (editor.dirty && editor.draftId !== d.id) {
              const ok = await confirmDialog({
                title: 'Load this draft?',
                message: 'Your current machine has unsaved changes that will be replaced.',
                confirmLabel: 'Load draft',
              });
              if (!ok) return;
            }
            editor = {
              draftId: d.id,
              title: d.title,
              description: d.description,
              difficulty: d.difficulty,
              blueprint: deepCloneBlueprint(d.blueprint),
              remixedFrom: d.remixedFrom,
              remixLabel: d.remixedFrom ? 'Remix (attribution kept)' : null,
              dirty: false,
            };
            persistSession();
            dlg.close();
            if (tab !== 'build') await setTab('build');
            else enterBuild();
            toast.show(`Loaded “${d.title}”.`, 'success');
          })();
        });
        const del = button(`Delete ${d.title}`, { cls: 'rr-btn--icon rr-btn--ghost', icon: ICONS.trash, iconOnly: true }, () => {
          void (async () => {
            const ok = await confirmDialog({ title: 'Delete draft?', message: `“${d.title}” will be removed. This can’t be undone.`, confirmLabel: 'Delete', danger: true });
            if (!ok) return;
            try {
              const res = await api.deleteDraft(d.id);
              if (editor.draftId === d.id) editor = { ...editor, draftId: null, dirty: true };
              render(res.drafts);
              toast.show('Draft deleted.', 'info');
            } catch (err) {
              toast.show(`Couldn’t delete: ${errMsg(err)}`, 'error');
            }
          })();
        });
        list.append(
          h('div', { cls: 'rr-draft-row' }, [
            createThumbnail(d.blueprint, 112, 64, `Preview of ${d.title}`),
            h('div', { cls: 'rr-draft-info' }, [
              h('strong', { text: d.title }),
              h('span', { cls: 'rr-muted rr-small', text: `Updated ${new Date(d.updatedAt).toLocaleString()}` }),
            ]),
            load,
            del,
          ])
        );
      }
    };
    api
      .drafts()
      .then((res) => render(res.drafts))
      .catch((err: unknown) => {
        clear(list);
        list.append(h('div', { cls: 'rr-empty rr-empty--error', attrs: { role: 'alert' } }, [h('p', { text: `Couldn’t load drafts: ${errMsg(err)}` })]));
      });
  }

  function startVerify() {
    const bp = currentBuildBlueprint();
    const errors: string[] = [];
    const t = validateTitle(editor.title);
    if (!t.ok) errors.push(...t.errors.map((e) => `Title: ${e}`));
    const d = validateDescription(editor.description);
    if (!d.ok) errors.push(...d.errors.map((e) => `Description: ${e}`));
    if (!DIFFICULTIES.includes(editor.difficulty)) errors.push('Pick a difficulty');
    const b = validateBlueprint(bp);
    if (!b.ok) errors.push(...b.errors.map((e) => `Machine: ${e}`));
    if (errors.length || !b.ok) {
      openDialog({
        title: 'Fix these before publishing',
        tone: 'warning',
        body: [
          h('p', { text: 'Your machine isn’t ready yet:' }),
          h('ul', { cls: 'rr-error-list' }, errors.map((e) => h('li', { text: e }))),
        ],
        actions: [{ label: 'Back to editor', variant: 'primary', onClick: () => undefined }],
      });
      return;
    }
    verifyBlueprint = b.value;
    mode = 'verify';
    loadBoard({ mode: 'play', blueprint: b.value, solution: null });
    say('Verification run. Solve your own machine to publish it.');
    boardWrap.focus({ preventScroll: true });
  }

  function backToEditor() {
    if (publishing) return;
    hideResult();
    enterBuild();
  }

  async function publish(bp: MachineBlueprint, solution: Solution) {
    if (publishing) return;
    publishing = true;
    try {
      const res = await api.createChallenge({
        title: editor.title,
        description: editor.description,
        difficulty: editor.difficulty,
        blueprint: bp,
        verification: solution,
        remixedFrom: editor.remixedFrom,
      });
      audio.play('challenge_publish');
      const created = res.challenge;
      editor = { ...editor, dirty: false };
      persistSession();
      editorPanel.setStatus('Published', 'saved');
      hideResult();
      feed.refresh();
      if (boot) boot = { ...boot, community: { ...boot.community, publishedCount: boot.community.publishedCount + 1 } };
      renderAppbar();
      showPublished(created);
    } catch (err) {
      showResultCard(false, 'Couldn’t publish', [h('p', { text: errMsg(err) })], [
        button('Try again', { cls: 'rr-btn--primary', icon: ICONS.reset }, () => doReset()),
        button('Back to editor', { cls: 'rr-btn--ghost', icon: ICONS.wrench }, () => backToEditor()),
      ]);
    } finally {
      publishing = false;
    }
  }

  function showPublished(c: ChallengeDetail) {
    const postStatus = h('div', { cls: 'rr-post-status', attrs: { 'aria-live': 'polite' } });
    const postBtn = button('Create Reddit post', { cls: 'rr-btn--primary', icon: ICONS.upload }, () => {
      postBtn.disabled = true;
      postStatus.textContent = 'Creating post…';
      api
        .publishPost(c.id)
        .then((res) => {
          clear(postStatus);
          postStatus.append(
            h('p', { text: `Post created (${res.postId}).` }),
            h('p', { cls: 'rr-url', text: res.url }),
            button('Open post', { cls: 'rr-btn--ghost rr-btn--sm', icon: ICONS.arrowRight }, () => openExternal(res.url))
          );
        })
        .catch((err: unknown) => {
          postBtn.disabled = false;
          postStatus.textContent = errMsg(err);
          postStatus.classList.add('is-warn');
        });
    });
    openDialog({
      title: 'Machine published!',
      tone: 'success',
      body: [
        createThumbnail(c.blueprint, 360, 135, `Preview of ${c.title}`),
        h('p', { text: `“${c.title}” is now in the community feed. Share it as its own Reddit post so others can find it.` }),
        h('div', { cls: 'rr-dialog-inline' }, [postBtn]),
        postStatus,
      ],
      actions: [
        {
          label: 'Play it',
          variant: 'success',
          icon: ICONS.play,
          onClick: () => {
            challenge = c;
            void setTab('play', { reload: true, skipConfirm: true });
          },
        },
        {
          label: 'Back to editor',
          variant: 'ghost',
          onClick: () => backToEditor(),
        },
      ],
    });
  }

  async function remix() {
    const c = challenge;
    if (!c) return;
    if (editor.dirty) {
      const ok = await confirmDialog({
        title: 'Replace your current machine?',
        message: 'Remixing opens this machine in the editor and replaces your unsaved changes.',
        confirmLabel: 'Remix',
      });
      if (!ok) return;
    }
    const title = `Remix: ${c.title}`.slice(0, LIMITS.titleMax);
    editor = {
      draftId: null,
      title,
      description: c.description.slice(0, LIMITS.descriptionMax),
      difficulty: c.difficulty,
      blueprint: deepCloneBlueprint(c.blueprint),
      remixedFrom: c.id === OFFLINE_ID ? null : c.id,
      remixLabel: `Remix of “${c.title}” by ${creatorLabel(c)}`,
      dirty: true,
    };
    persistSession();
    hideResult();
    if (tab === 'build') enterBuild();
    else await setTab('build', { skipConfirm: true });
    toast.show('Remix opened in the editor. The original stays untouched.', 'success');
  }

  function openExternal(url: string) {
    void import('@devvit/web/client')
      .then((m) => m.navigateTo(url))
      .catch(() => toast.show(`Open this link in Reddit: ${url}`, 'info'));
  }

  // ---------------------------------------------------------------- moderation
  function closeModMenu() {
    modMenu.hidden = true;
    modBtn.setAttribute('aria-expanded', 'false');
  }
  function toggleModMenu() {
    if (!modMenu.hidden) {
      closeModMenu();
      return;
    }
    const c = challenge;
    if (!c) return;
    clear(modMenu);
    const item = (label: string, icon: string, fn: () => void) => {
      const b = button(label, { cls: 'rr-menu-item', icon }, () => {
        closeModMenu();
        fn();
      });
      b.setAttribute('role', 'menuitem');
      return b;
    };
    modMenu.append(
      c.featured
        ? item('Unfeature', ICONS.star, () => void moderate('unfeature'))
        : item('Feature', ICONS.star, () => void moderate('feature')),
      item('Hide from feeds', ICONS.close, () => void moderate('hide'))
    );
    modMenu.hidden = false;
    modBtn.setAttribute('aria-expanded', 'true');
    modMenu.querySelector<HTMLElement>('button')?.focus();
  }
  modMenu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeModMenu();
      modBtn.focus();
    }
  });
  document.addEventListener('pointerdown', (e) => {
    if (modMenu.hidden) return;
    const t = e.target;
    if (t instanceof Node && (modMenu.contains(t) || modBtn.contains(t))) return;
    closeModMenu();
  });

  async function moderate(action: 'hide' | 'feature' | 'unfeature') {
    const c = challenge;
    if (!c) return;
    if (action === 'hide') {
      const ok = await confirmDialog({
        title: 'Hide this challenge?',
        message: `“${c.title}” will be removed from community feeds and leaderboards.`,
        confirmLabel: 'Hide challenge',
        danger: true,
      });
      if (!ok) return;
    }
    try {
      const res = await api.moderate(c.id, { action });
      if (action === 'hide') {
        toast.show('Challenge hidden from feeds.', 'success');
        feed.refresh();
        if (boot) loadPlay(boot.daily.challenge);
      } else {
        challenge = res.challenge;
        toast.show(action === 'feature' ? 'Challenge featured.' : 'Challenge unfeatured.', 'success');
        feed.refresh();
        renderHeader();
      }
    } catch (err) {
      toast.show(`Moderation failed: ${errMsg(err)}`, 'error');
    }
  }

  // ---------------------------------------------------------------- dialogs
  function shortcutList(): HTMLElement {
    const rows: [string, string][] = [
      ['R / Shift+R', 'Rotate selected part 15° right / left'],
      ['F', 'Flip conveyor or gear direction, magnet mode'],
      ['Arrow keys', 'Nudge selected part 10 units (Shift: 1 unit)'],
      ['[ and ]', 'Select previous / next part'],
      ['Delete / Backspace', 'Delete selected part'],
      ['Ctrl+Z / Ctrl+Shift+Z', 'Undo / redo (also Ctrl+Y)'],
      ['Space', 'Run or reset (when the board has focus)'],
      ['Escape', 'Clear selection / close'],
    ];
    return h('dl', { cls: 'rr-keys' }, rows.flatMap(([k, d]) => [h('dt', {}, [h('kbd', { text: k })]), h('dd', { text: d })]));
  }

  function openCommunity() {
    if (drawer) return;
    click();
    drawer = openDialog({
      title: 'Community Challenges',
      sheet: true,
      body: [feed.el],
      onClose: () => {
        drawer = null;
        rail.prepend(feed.el);
      },
    });
  }

  function restartTour() {
    tour.stop();
    const begin = () => {
      if (runState !== 'editing') doReset();
      tourAutoTried = true;
      tour.start();
    };
    if (tab !== 'play') void setTab('play').then(() => window.setTimeout(begin, 250));
    else window.setTimeout(begin, 60);
  }

  function openHelp() {
    const art = [PART_ART.ramp, ICONS.grid, ICONS.play, PART_ART.basket];
    openDialog({
      title: 'How to play',
      wide: true,
      body: [
        h('ol', { cls: 'rr-steps' }, ONBOARDING_STEPS.map((s, i) =>
          h('li', { cls: 'rr-step' }, [h('span', { cls: 'rr-step-num', text: String(i + 1) }), svgIcon(art[i] ?? ICONS.help, 'rr-step-art'), h('span', { text: s })])
        )),
        h('p', { cls: 'rr-muted', text: 'Each challenge gives you a small budget of parts. Drag a part from the tray onto the grid — or tap a part, then tap the grid. Select a placed part to rotate, flip, resize or delete it.' }),
        h('details', { cls: 'rr-details' }, [h('summary', { text: 'Keyboard shortcuts' }), shortcutList()]),
      ],
      actions: [
        { label: 'Restart tour', variant: 'ghost', icon: ICONS.play, onClick: () => restartTour() },
        { label: 'Got it', variant: 'primary', onClick: () => undefined },
      ],
    });
  }

  function openSettings() {
    const mk = (id: string, label: string, checked: boolean, onChange: (v: boolean) => void) => {
      const input = h('input', { attrs: { type: 'checkbox', id, role: 'switch' } });
      input.checked = checked;
      input.addEventListener('change', () => onChange(input.checked));
      return h('label', { cls: 'rr-switch', attrs: { for: id } }, [input, h('span', { cls: 'rr-switch-track' }), h('span', { text: label })]);
    };
    const slider = (id: string, label: string, value: number, onInput: (v: number) => void, onCommit: () => void) => {
      const input = h('input', { attrs: { type: 'range', min: '0', max: '100', step: '5', id } });
      input.value = String(Math.round(value * 100));
      const out = h('span', { cls: 'rr-range-value', text: `${input.value}%` });
      input.addEventListener('input', () => {
        out.textContent = `${input.value}%`;
        onInput(Number(input.value) / 100);
      });
      input.addEventListener('change', onCommit);
      return h('div', { cls: 'rr-field' }, [
        h('label', { cls: 'rr-label', attrs: { for: id } }, [h('span', { text: label }), out]),
        input,
      ]);
    };
    const s0 = audio.getSettings();
    openDialog({
      title: 'Settings',
      body: [
        mk('rr-set-sound', 'Sound', !audio.muted, (v) => audio.setMuted(!v)),
        slider('rr-vol', 'Master volume', s0.master, (v) => audio.setVolume(v), () => audio.play('ui_click')),
        slider('rr-vol-music', 'Music', s0.music, (v) => audio.setMusicVolume(v), () => undefined),
        slider('rr-vol-sfx', 'Sound effects', s0.sfx, (v) => audio.setSfxVolume(v), () => audio.play('part_place')),
        mk('rr-set-motion', 'Reduce motion', settings.reducedMotion, (v) => {
          settings = { ...settings, reducedMotion: v };
          writeJson(KEYS.settings, settings);
          root.classList.toggle('rr-reduced-motion', v);
          board?.setReducedMotion(v);
        }),
        mk('rr-set-snap', 'Snap parts to the grid', settings.snap, (v) => {
          settings = { ...settings, snap: v };
          writeJson(KEYS.settings, settings);
          board?.setSnap(v);
          renderControls();
        }),
        mk('rr-set-ghost', 'Show the last run’s path (ghost path)', settings.ghostPath, (v) => {
          settings = { ...settings, ghostPath: v };
          writeJson(KEYS.settings, settings);
          board?.setGhostPath(v);
        }),
        h('details', { cls: 'rr-details' }, [h('summary', { text: 'Keyboard shortcuts' }), shortcutList()]),
      ],
      actions: [{ label: 'Done', variant: 'primary', onClick: () => undefined }],
    });
  }

  // ---------------------------------------------------------------- keyboard
  document.addEventListener('keydown', (e) => {
    if (dialogOpen()) return;
    if (isTypingTarget(e.target)) return;
    if (tab !== 'play' && tab !== 'build') return;
    const b = board;
    if (!b) return;
    const mod = e.ctrlKey || e.metaKey;
    const editing = runState === 'editing';
    const key = e.key;
    if (key === 'Escape') {
      palette.closeMore();
      closeModMenu();
      if (!resultEl.hidden) hideResult();
      b.clearSelection();
      b.setArmedPart(null);
      armed = null;
      renderPalette();
      return;
    }
    if (key === ' ' && document.activeElement === boardWrap) {
      e.preventDefault();
      if (runState === 'editing') runOrRestart();
      else doReset();
      return;
    }
    if (mod && (key === 'z' || key === 'Z')) {
      if (!editing) return;
      e.preventDefault();
      if (e.shiftKey) b.redo();
      else b.undo();
      return;
    }
    if (mod && (key === 'y' || key === 'Y')) {
      if (!editing) return;
      e.preventDefault();
      b.redo();
      return;
    }
    if (mod || e.altKey || !editing) return;
    if (key === 'r' || key === 'R') {
      if (!selection) return;
      b.rotateSelected(e.shiftKey ? -1 : 1);
    } else if (key === 'f' || key === 'F') {
      if (!selection) return;
      b.flipSelected();
    } else if (key === 'Delete' || key === 'Backspace') {
      if (!selection) return;
      e.preventDefault();
      b.deleteSelected();
    } else if (key === '[' || key === ']') {
      b.selectNext(key === ']' ? 1 : -1);
    } else if (key.startsWith('Arrow') && selection && !selection.locked) {
      e.preventDefault();
      const step = e.shiftKey ? 1 : 10;
      const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
      const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
      b.nudgeSelected(dx, dy);
    }
  });

  // ---------------------------------------------------------------- bootstrap
  function showBanner(text: string, retry: boolean) {
    clear(banner);
    banner.hidden = false;
    banner.append(svgIcon(ICONS.help), h('span', { text }));
    if (retry) banner.append(button('Retry', { cls: 'rr-btn--ghost rr-btn--sm', icon: ICONS.reset }, () => runBootstrap()));
  }

  function runBootstrap() {
    banner.hidden = true;
    headerLoading = !challenge;
    renderHeader();
    api
      .bootstrap()
      .then(async (b) => {
        boot = b;
        serverOffset = b.serverTime - Date.now();
        renderAppbar();
        if (tab === 'daily') dailyView.render(b, serverOffset);
        let target: ChallengeDetail = b.daily.challenge;
        if (b.postChallengeId && b.postChallengeId !== b.daily.challenge.id) {
          try {
            target = (await api.challenge(b.postChallengeId)).challenge;
          } catch (err) {
            toast.show(`Couldn’t open this post’s challenge (${errMsg(err)}). Showing today’s challenge.`, 'warning');
          }
        }
        const wasOffline = !challenge || challenge.id === OFFLINE_ID;
        challenge = target;
        headerLoading = false;
        if (wasOffline && mode === 'play') loadPlay(target);
        else renderAll();
        if (readJson(KEYS.tutorialDone) !== true) window.setTimeout(() => maybeStartTour(), 150);
        else window.setTimeout(() => maybeShowRotateHint(), 600);
      })
      .catch((err: unknown) => {
        headerLoading = false;
        showBanner(`Couldn’t reach the Rube Relay server: ${errMsg(err)} You can keep practising offline.`, true);
        if (!challenge) {
          const off = offlineChallenge();
          if (off && mode === 'play') loadPlay(off);
          else challenge = off;
        }
        renderAll();
      });
  }

  // ---------------------------------------------------------------- go
  root.classList.toggle('rr-reduced-motion', settings.reducedMotion);
  root.dataset.tab = tab;
  communityBtn.hidden = tab !== 'play';
  root.classList.add('rr-entering');
  window.setTimeout(() => root.classList.remove('rr-entering'), 1100);
  fitter.refresh();
  renderAppbar();
  startBoard();
  renderAll();
  feed.refresh();
  runBootstrap();

  window.addEventListener('pagehide', () => {
    audio.dispose();
    for (const u of boardUnsubs) u();
    try {
      board?.destroy();
    } catch {
      /* ignore */
    }
  });
  // Escape also closes the top dialog if focus somehow left it.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dialogOpen() && !(document.activeElement instanceof Node && dialogLayer.contains(document.activeElement))) {
      closeTopDialog();
    }
  });
}
