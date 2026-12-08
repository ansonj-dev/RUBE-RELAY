/** In-app dialogs (focus-trapped, focus-restoring) and toasts. No window.alert / confirm. */
import { button, focusables, h, svgIcon, type Child } from './dom.ts';
import { ICONS } from './icons.ts';

export type DialogAction = {
  label: string;
  variant?: 'primary' | 'danger' | 'ghost' | 'success';
  icon?: string;
  /** Return false to keep the dialog open. */
  onClick: (close: () => void) => void | boolean;
};

export type DialogOptions = {
  title: string;
  body: readonly Child[];
  actions?: readonly DialogAction[];
  /** Escape / backdrop / close button allowed (default true). */
  dismissible?: boolean;
  wide?: boolean;
  /** Bottom sheet on phones, side drawer on wider screens. */
  sheet?: boolean;
  tone?: 'default' | 'success' | 'warning';
  onClose?: () => void;
};

export type DialogHandle = {
  panel: HTMLElement;
  body: HTMLElement;
  actions: HTMLElement;
  close: () => void;
};

let layer: HTMLElement | null = null;
const stack: DialogHandle[] = [];
let titleSeq = 0;

export function setDialogLayer(el: HTMLElement): void {
  layer = el;
}

export function dialogOpen(): boolean {
  return stack.length > 0;
}

export function openDialog(opts: DialogOptions): DialogHandle {
  const host = layer ?? document.body;
  const restore = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const titleId = `rr-dlg-title-${++titleSeq}`;
  const dismissible = opts.dismissible !== false;
  const backdrop = h('div', { cls: `rr-dialog-backdrop${opts.sheet ? ' rr-dialog-backdrop--sheet' : ''}` });
  const panel = h('div', {
    cls: `rr-dialog rr-panel${opts.wide ? ' rr-dialog--wide' : ''}${opts.sheet ? ' rr-dialog--sheet' : ''} rr-dialog--${opts.tone ?? 'default'}`,
    attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId, tabindex: '-1' },
  });
  const head = h('div', { cls: 'rr-dialog-head' }, [h('h2', { cls: 'rr-dialog-title', text: opts.title, attrs: { id: titleId } })]);
  const body = h('div', { cls: 'rr-dialog-body' }, opts.body);
  const actions = h('div', { cls: 'rr-dialog-actions' });
  panel.append(head, body, actions);
  backdrop.append(panel);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    backdrop.remove();
    const i = stack.indexOf(handle);
    if (i >= 0) stack.splice(i, 1);
    opts.onClose?.();
    if (restore && restore.isConnected) restore.focus();
  };
  const handle: DialogHandle = { panel, body, actions, close };

  if (dismissible) {
    head.append(button('Close', { cls: 'rr-btn--icon rr-btn--ghost', icon: ICONS.close, iconOnly: true }, close));
    backdrop.addEventListener('pointerdown', (e) => {
      if (e.target === backdrop) close();
    });
  }
  for (const a of opts.actions ?? []) {
    const b = button(a.label, { cls: `rr-btn--${a.variant ?? 'ghost'}`, ...(a.icon ? { icon: a.icon } : {}) }, () => {
      const keep = a.onClick(close);
      if (keep !== false) close();
    });
    actions.append(b);
  }
  if (!actions.childElementCount) actions.hidden = true;

  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (dismissible) close();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = focusables(panel);
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      e.preventDefault();
      return;
    }
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
  // Global shortcut handlers ignore keys while a dialog is open.
  panel.addEventListener('keyup', (e) => e.stopPropagation());

  host.append(backdrop);
  stack.push(handle);
  const firstAction = actions.querySelector<HTMLElement>('button');
  const firstField = body.querySelector<HTMLElement>('input, select, textarea, button');
  (firstField ?? firstAction ?? panel).focus();
  return handle;
}

export function confirmDialog(opts: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    let result = false;
    openDialog({
      title: opts.title,
      body: [h('p', { text: opts.message })],
      onClose: () => resolve(result),
      actions: [
        { label: opts.cancelLabel ?? 'Cancel', variant: 'ghost', onClick: () => undefined },
        {
          label: opts.confirmLabel,
          variant: opts.danger ? 'danger' : 'primary',
          onClick: () => {
            result = true;
          },
        },
      ],
    });
  });
}

export function closeTopDialog(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export type Toaster = { show: (message: string, kind?: ToastKind) => void };

export function createToaster(host: HTMLElement, cls = 'rr-toasts'): Toaster {
  const box = h('div', { cls, attrs: { role: 'status', 'aria-live': 'polite' } });
  host.append(box);
  const iconFor: Record<ToastKind, string> = {
    info: ICONS.help,
    success: ICONS.check,
    warning: ICONS.help,
    error: ICONS.close,
  };
  return {
    show(message, kind = 'info') {
      const last = box.lastElementChild;
      if (last && last.textContent === message) return;
      const t = h('div', { cls: `rr-toast rr-toast--${kind}` }, [svgIcon(iconFor[kind]), h('span', { text: message })]);
      box.append(t);
      while (box.childElementCount > 3) box.firstElementChild?.remove();
      window.setTimeout(() => {
        t.classList.add('rr-toast--out');
        window.setTimeout(() => t.remove(), 300);
      }, 3200);
    },
  };
}
