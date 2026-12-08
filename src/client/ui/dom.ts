/** Tiny DOM helpers. User data only ever goes through textContent / attributes. */

export type Child = Node | string | null | undefined | false;

export type ElOptions = {
  cls?: string;
  text?: string;
  attrs?: Record<string, string>;
};

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  opts: ElOptions = {},
  children: readonly Child[] = []
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (opts.cls) el.className = opts.cls;
  if (opts.text !== undefined) el.textContent = opts.text;
  if (opts.attrs) for (const [k, v] of Object.entries(opts.attrs)) el.setAttribute(k, v);
  append(el, children);
  return el;
}

export function append(el: Element, children: readonly Child[]): void {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
}

/**
 * Wraps a STATIC, trusted SVG markup string (from icons.ts / parts-art.ts) in a
 * span. Never pass user data here.
 */
export function svgIcon(markup: string, cls = 'rr-icon'): HTMLSpanElement {
  const span = document.createElement('span');
  span.className = cls;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = markup;
  return span;
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function button(
  label: string,
  opts: { cls?: string; icon?: string; ariaLabel?: string; title?: string; iconOnly?: boolean } = {},
  onClick?: (e: MouseEvent) => void
): HTMLButtonElement {
  const b = h('button', { cls: `rr-btn ${opts.cls ?? ''}`.trim(), attrs: { type: 'button' } });
  if (opts.icon) b.append(svgIcon(opts.icon));
  if (!opts.iconOnly) b.append(h('span', { cls: 'rr-btn-label', text: label }));
  if (opts.iconOnly || opts.ariaLabel) b.setAttribute('aria-label', opts.ariaLabel ?? label);
  if (opts.title ?? opts.iconOnly) b.title = opts.title ?? label;
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export function setLabel(b: HTMLButtonElement, label: string): void {
  const l = b.querySelector('.rr-btn-label');
  if (l) l.textContent = label;
}

/** False when the player (or the OS) asked for reduced motion. */
export function motionOk(): boolean {
  if (document.querySelector('.rr-reduced-motion')) return false;
  try {
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return true;
  }
}

/** Short one-shot WAAPI animation (transform / opacity only); skipped under reduced motion. */
export function animateOnce(el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions): void {
  if (!motionOk() || typeof el.animate !== 'function') return;
  try {
    el.animate(frames, opts);
  } catch {
    /* ignore */
  }
}

export function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable) return true;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function focusables(root: Element): HTMLElement[] {
  const sel =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(root.querySelectorAll<HTMLElement>(sel)).filter(
    (el) => !el.hidden && el.offsetParent !== null
  );
}
