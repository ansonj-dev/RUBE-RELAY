/**
 * Static, trusted toy-style SVG illustrations for the part palette (64×48).
 * Shared light direction: top-left highlight, soft bottom shadow.
 */
import type { ComponentType } from '../../shared/blueprint.ts';

const wrap = (body: string) =>
  `<svg viewBox="0 0 64 48" width="64" height="48" focusable="false"><ellipse cx="32" cy="44" rx="22" ry="3" fill="#000" opacity=".28"/>${body}</svg>`;

const WOOD = 'fill="#d98b38" stroke="#7a4317" stroke-width="1.6"';

export const PART_ART: Record<ComponentType | 'more', string> = {
  ramp: wrap(
    `<g transform="rotate(-24 32 26)"><rect x="6" y="21" width="52" height="11" rx="3" ${WOOD}/><rect x="8" y="22.5" width="48" height="3" rx="1.5" fill="#f3bd6a"/><path d="M14 29h10M30 28.5h14" stroke="#a9611f" stroke-width="1" stroke-linecap="round"/></g>`
  ),
  lever: wrap(
    `<path d="M26 40 32 27l6 13Z" fill="#8a9bb3" stroke="#3b4a63" stroke-width="1.6" stroke-linejoin="round"/><g transform="rotate(-14 32 24)"><rect x="5" y="19" width="54" height="8" rx="3" ${WOOD}/><rect x="7" y="20.3" width="50" height="2.4" rx="1.2" fill="#f3bd6a"/></g><circle cx="32" cy="24.5" r="3.6" fill="#c8d3e3" stroke="#3b4a63" stroke-width="1.6"/>`
  ),
  bumper: wrap(
    `<rect x="18" y="34" width="28" height="7" rx="2" fill="#6f7f99" stroke="#2f3b52" stroke-width="1.6"/><path d="M21 34c3-2 3-4 0-6s-3-4 0-6M43 34c-3-2-3-4 0-6s3-4 0-6" stroke="#c8d3e3" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M26 33c-2-2-2-4 0-6s2-4 0-6M38 33c2-2 2-4 0-6s-2-4 0-6" stroke="#9fb0c8" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="15" rx="15" ry="7" fill="#f0444d" stroke="#7d1018" stroke-width="1.6"/><ellipse cx="32" cy="12.5" rx="11" ry="3.6" fill="#ff8a8f"/><ellipse cx="27" cy="11.5" rx="3.5" ry="1.4" fill="#fff" opacity=".7"/>`
  ),
  fan: wrap(
    `<rect x="12" y="4" width="40" height="38" rx="7" fill="#e33f48" stroke="#7d1018" stroke-width="1.8"/><circle cx="32" cy="23" r="15" fill="#bfe4ff" stroke="#2b4d70" stroke-width="1.6"/><g fill="#3f8fd6" stroke="#1d4e80" stroke-width="1"><path d="M32 23c-1-7 2-11 6-10 2 1 1 5-6 10Z"/><path d="M32 23c7-1 11 2 10 6-1 2-5 1-10-6Z"/><path d="M32 23c1 7-2 11-6 10-2-1-1-5 6-10Z"/><path d="M32 23c-7 1-11-2-10-6 1-2 5-1 10 6Z"/></g><circle cx="32" cy="23" r="3" fill="#eaf5ff" stroke="#1d4e80" stroke-width="1.2"/><path d="M19 10a17 17 0 0 1 8-4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>`
  ),
  gear: wrap(
    `<g transform="translate(32 23)"><path d="M-3.4-19h6.8l1.2 4.7 4.4 1.8 4.2-2.5 4.8 4.8-2.5 4.2 1.8 4.4L22-3.4v6.8l-4.7 1.2-1.8 4.4 2.5 4.2-4.8 4.8-4.2-2.5-4.4 1.8L3.4 22h-6.8l-1.2-4.7-4.4-1.8-4.2 2.5-4.8-4.8 2.5-4.2-1.8-4.4L-22 3.4v-6.8l4.7-1.2 1.8-4.4-2.5-4.2 4.8-4.8 4.2 2.5 4.4-1.8Z" transform="scale(.92)" fill="#ffa21f" stroke="#9a4d00" stroke-width="1.8" stroke-linejoin="round"/><circle r="9" fill="#ffc451" stroke="#9a4d00" stroke-width="1.6"/><circle r="4" fill="#5b3a12" stroke="#2c1a05" stroke-width="1.2"/><path d="M-12-8a14 14 0 0 1 8-5" stroke="#ffe3a3" stroke-width="2" stroke-linecap="round"/></g>`
  ),
  conveyor: wrap(
    `<rect x="4" y="16" width="56" height="16" rx="8" fill="#3a4660" stroke="#1a2234" stroke-width="1.8"/><rect x="7" y="18.5" width="50" height="11" rx="5.5" fill="#56647f"/><g fill="#c8d3e3" stroke="#2f3b52" stroke-width="1.2"><circle cx="12" cy="24" r="4"/><circle cx="52" cy="24" r="4"/></g><g fill="#9fb0c8"><circle cx="23" cy="24" r="2.2"/><circle cx="32" cy="24" r="2.2"/><circle cx="41" cy="24" r="2.2"/></g><path d="M26 21l3 3-3 3M35 21l3 3-3 3" stroke="#48e4d2" stroke-width="1.6" fill="none" stroke-linecap="round"/>`
  ),
  magnet: wrap(
    `<path d="M14 26V18a18 18 0 0 1 36 0v8H39v-8a7 7 0 0 0-14 0v8Z" fill="#e8363f" stroke="#7d1018" stroke-width="1.8" stroke-linejoin="round"/><path d="M18 15a14 14 0 0 1 12-9" stroke="#ff9aa0" stroke-width="2.4" fill="none" stroke-linecap="round"/><rect x="14" y="26" width="11" height="12" rx="1.5" fill="#d9e2ee" stroke="#3b4a63" stroke-width="1.6"/><rect x="39" y="26" width="11" height="12" rx="1.5" fill="#d9e2ee" stroke="#3b4a63" stroke-width="1.6"/>`
  ),
  ball: wrap(
    `<circle cx="32" cy="23" r="16" fill="#e8343e" stroke="#7d1018" stroke-width="1.8"/><circle cx="32" cy="23" r="16" fill="url(#rrBallShade)"/><defs><radialGradient id="rrBallShade" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#5a0008" stop-opacity=".35"/></radialGradient></defs><ellipse cx="26" cy="16" rx="4.5" ry="3" fill="#fff" opacity=".85"/>`
  ),
  basket: wrap(
    `<path d="M10 14h44l-6 26H16Z" fill="#ff9d1f" stroke="#9a4d00" stroke-width="1.8" stroke-linejoin="round"/><path d="M18 14l3 26M27 14l1 26M37 14l-1 26M46 14l-3 26M12 22h40M14 31h36" stroke="#9a4d00" stroke-width="1.3"/><rect x="7" y="10" width="50" height="5" rx="2.5" fill="#ffc451" stroke="#9a4d00" stroke-width="1.6"/>`
  ),
  crate: wrap(
    `<rect x="14" y="6" width="36" height="34" rx="3" fill="#d98b38" stroke="#7a4317" stroke-width="1.8"/><rect x="18" y="10" width="28" height="26" rx="1.5" fill="none" stroke="#a9611f" stroke-width="1.6"/><path d="M19 11l26 24M45 11 19 35" stroke="#a9611f" stroke-width="3" stroke-linecap="round"/><path d="M16 8.5h20" stroke="#f3bd6a" stroke-width="1.6" stroke-linecap="round"/>`
  ),
  more: `<svg viewBox="0 0 64 48" width="64" height="48" focusable="false"><g fill="#e7eefb"><circle cx="20" cy="24" r="5"/><circle cx="32" cy="24" r="5"/><circle cx="44" cy="24" r="5"/></g></svg>`,
};
