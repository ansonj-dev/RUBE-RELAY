/** Build-mode editor panel shown in the right rail. */
import {
  CATALOG,
  DIFFICULTIES,
  LIMITS,
  PLACEABLE_TYPES,
  inventoryTotal,
  type Difficulty,
  type Inventory,
  type PlaceableType,
} from '../../shared/blueprint.ts';
import { button, h, svgIcon } from './dom.ts';
import { difficultyLabel } from './format.ts';
import { ICONS } from './icons.ts';
import { PART_ART } from './parts-art.ts';

export type EditorMeta = {
  title: string;
  description: string;
  difficulty: Difficulty;
  inventory: Inventory;
};

export type EditorCallbacks = {
  onChange: () => void;
  onNew: () => void;
  onSave: () => void;
  onDrafts: () => void;
  onTestRun: () => void;
  onPublish: () => void;
};

export type EditorPanel = {
  el: HTMLElement;
  getMeta: () => EditorMeta;
  setMeta: (m: EditorMeta) => void;
  setStatus: (text: string, kind: 'saved' | 'unsaved' | 'local' | 'saving' | 'error') => void;
  setComponentCount: (n: number) => void;
  setRemixNote: (text: string | null) => void;
  setBusy: (busy: boolean) => void;
};

export function createEditorPanel(cb: EditorCallbacks): EditorPanel {
  let inventory: Inventory = {};
  const status = h('span', { cls: 'rr-save-status', attrs: { role: 'status' } });
  const remix = h('p', { cls: 'rr-remix-note' });
  remix.hidden = true;

  const titleIn = h('input', {
    cls: 'rr-input',
    attrs: { id: 'rr-ed-title', type: 'text', maxlength: String(LIMITS.titleMax), autocomplete: 'off', placeholder: 'Name your machine' },
  });
  const titleCount = h('span', { cls: 'rr-counter' });
  const descIn = h('textarea', {
    cls: 'rr-input rr-textarea',
    attrs: { id: 'rr-ed-desc', maxlength: String(LIMITS.descriptionMax), rows: '2', placeholder: 'A short hint for solvers (optional)' },
  });
  const descCount = h('span', { cls: 'rr-counter' });
  const diffSel = h('select', { cls: 'rr-input', attrs: { id: 'rr-ed-diff' } });
  for (const d of DIFFICULTIES) diffSel.append(h('option', { text: difficultyLabel(d), attrs: { value: d } }));

  const counts = () => {
    titleCount.textContent = `${titleIn.value.length}/${LIMITS.titleMax}`;
    descCount.textContent = `${descIn.value.length}/${LIMITS.descriptionMax}`;
  };
  titleIn.addEventListener('input', () => {
    counts();
    cb.onChange();
  });
  descIn.addEventListener('input', () => {
    counts();
    cb.onChange();
  });
  diffSel.addEventListener('change', () => cb.onChange());

  const invTotal = h('span', { cls: 'rr-counter' });
  const steppers = new Map<PlaceableType, { val: HTMLElement; dec: HTMLButtonElement; inc: HTMLButtonElement }>();
  const invList = h('ul', { cls: 'rr-inv-list', attrs: { 'aria-label': 'Solver inventory' } });
  for (const t of PLACEABLE_TYPES) {
    const label = CATALOG[t].label;
    const val = h('output', { cls: 'rr-step-val', attrs: { 'aria-live': 'polite' } });
    const dec = button(`Fewer ${label} parts`, { cls: 'rr-btn--step', icon: ICONS.minus, iconOnly: true }, () => change(t, -1));
    const inc = button(`More ${label} parts`, { cls: 'rr-btn--step', icon: ICONS.plus, iconOnly: true }, () => change(t, 1));
    steppers.set(t, { val, dec, inc });
    invList.append(
      h('li', { cls: 'rr-inv-row' }, [svgIcon(PART_ART[t], 'rr-inv-art'), h('span', { cls: 'rr-inv-name', text: label }), dec, val, inc])
    );
  }
  function change(t: PlaceableType, d: number) {
    const cur = inventory[t] ?? 0;
    const next = Math.max(0, Math.min(LIMITS.maxInventoryPerType, cur + d));
    if (d > 0 && inventoryTotal(inventory) >= LIMITS.maxSolutionParts) return;
    const inv: Inventory = { ...inventory };
    if (next > 0) inv[t] = next;
    else delete inv[t];
    inventory = inv;
    renderInv();
    cb.onChange();
  }
  function renderInv() {
    const total = inventoryTotal(inventory);
    invTotal.textContent = `${total} / ${LIMITS.maxSolutionParts}`;
    for (const [t, s] of steppers) {
      const v = inventory[t] ?? 0;
      s.val.textContent = String(v);
      s.dec.disabled = v <= 0;
      s.inc.disabled = v >= LIMITS.maxInventoryPerType || total >= LIMITS.maxSolutionParts;
    }
  }

  const compCount = h('span', { cls: 'rr-counter' });
  const btnNew = button('New', { cls: 'rr-btn--ghost', icon: ICONS.plus, ariaLabel: 'New machine', title: 'New machine' }, cb.onNew);
  const btnSave = button('Save', { cls: 'rr-btn--ghost', icon: ICONS.save, ariaLabel: 'Save draft', title: 'Save draft' }, cb.onSave);
  const btnDrafts = button('Drafts', { cls: 'rr-btn--ghost', icon: ICONS.folder, ariaLabel: 'My drafts', title: 'My drafts' }, cb.onDrafts);
  const btnTest = button('Test', { cls: 'rr-btn--ghost', icon: ICONS.play, ariaLabel: 'Test run', title: 'Test run' }, cb.onTestRun);
  const btnPublish = button('Verify & publish', { cls: 'rr-btn--primary rr-btn--block', icon: ICONS.upload }, cb.onPublish);

  const field = (id: string, label: string, input: HTMLElement, counter?: HTMLElement) =>
    h('div', { cls: 'rr-field' }, [
      h('div', { cls: 'rr-field-top' }, [h('label', { cls: 'rr-label', text: label, attrs: { for: id } }), counter ?? null]),
      input,
    ]);

  // On narrow layouts the fields collapse under the board; the actions stay visible.
  const toggle = h('button', {
    cls: 'rr-btn rr-btn--ghost rr-btn--sm rr-editor-toggle',
    attrs: { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'rr-ed-fields' },
  }, [h('span', { cls: 'rr-btn-label', text: 'Details' }), svgIcon(ICONS.arrowRight, 'rr-icon rr-editor-chev')]);
  const fields = h('div', { cls: 'rr-editor-fields', attrs: { id: 'rr-ed-fields' } });
  const el = h('section', { cls: 'rr-editor rr-panel is-collapsed', attrs: { 'aria-labelledby': 'rr-ed-head' } }, [
    h('div', { cls: 'rr-rail-head' }, [
      svgIcon(ICONS.wrenchBadge, 'rr-icon rr-badge-icon'),
      h('h2', { cls: 'rr-rail-title', text: 'Machine Editor', attrs: { id: 'rr-ed-head' } }),
      status,
      toggle,
    ]),
    fields,
  ]);
  toggle.addEventListener('click', () => {
    const open = el.classList.toggle('is-collapsed') === false;
    toggle.setAttribute('aria-expanded', String(open));
  });
  fields.append(
    remix,
    field('rr-ed-title', 'Title', titleIn, titleCount),
    field('rr-ed-desc', 'Description', descIn, descCount),
    field('rr-ed-diff', 'Difficulty', diffSel),
    h('div', { cls: 'rr-field' }, [
      h('div', { cls: 'rr-field-top' }, [h('span', { cls: 'rr-label', text: 'Solver parts budget' }), invTotal]),
      invList,
    ]),
    h('p', { cls: 'rr-field-top rr-small' }, [h('span', { cls: 'rr-label', text: 'Machine parts' }), compCount]),
    h('p', { cls: 'rr-muted rr-small', text: 'Publishing runs a verification: you must solve your own machine with the solver budget before it goes live.' })
  );
  el.append(h('div', { cls: 'rr-editor-foot' }, [h('div', { cls: 'rr-editor-actions' }, [btnNew, btnSave, btnDrafts, btnTest]), btnPublish]));

  counts();
  renderInv();

  return {
    el,
    getMeta: () => {
      const d = DIFFICULTIES.find((x) => x === diffSel.value) ?? 'easy';
      return { title: titleIn.value, description: descIn.value, difficulty: d, inventory: { ...inventory } };
    },
    setMeta(m) {
      titleIn.value = m.title;
      descIn.value = m.description;
      diffSel.value = m.difficulty;
      inventory = { ...m.inventory };
      counts();
      renderInv();
    },
    setStatus(text, kind) {
      status.textContent = text;
      status.className = `rr-save-status rr-save-status--${kind}`;
    },
    setComponentCount(n) {
      compCount.textContent = `${n} / ${LIMITS.maxComponents}`;
      compCount.classList.toggle('is-full', n >= LIMITS.maxComponents);
    },
    setRemixNote(text) {
      remix.hidden = !text;
      remix.textContent = text ?? '';
    },
    setBusy(busy) {
      for (const b of [btnSave, btnPublish, btnNew, btnDrafts]) b.disabled = busy;
    },
  };
}
