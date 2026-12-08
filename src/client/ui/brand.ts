/** Brand artwork: emblem (gear + red ball), wordmark, blueprint sketch. Static trusted SVG. */

let uid = 0;

export function emblemSvg(size = 64): string {
  const id = `rrEm${++uid}`;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" focusable="false" aria-hidden="true"><defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb8ec"/><stop offset="1" stop-color="#3d6fb3"/></linearGradient><radialGradient id="${id}b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff9aa0"/><stop offset=".35" stop-color="#f0444d"/><stop offset="1" stop-color="#9c0f1a"/></radialGradient></defs><g transform="translate(46 44)"><g class="rr-em-gear"><path d="M-7-40h14l2.4 9.6 8.9 3.7 8.5-5.1 9.9 9.9-5.1 8.5 3.7 8.9L45-7V7l-9.6 2.4-3.7 8.9 5.1 8.5-9.9 9.9-8.5-5.1-8.9 3.7L7 45H-7l-2.4-9.6-8.9-3.7-8.5 5.1-9.9-9.9 5.1-8.5-3.7-8.9L-45 7V-7l9.6-2.4 3.7-8.9-5.1-8.5 9.9-9.9 8.5 5.1 8.9-3.7Z" transform="scale(.86)" fill="url(#${id}g)" stroke="#0d1b3a" stroke-width="5" stroke-linejoin="round"/><circle r="16" fill="#1c3561" stroke="#0d1b3a" stroke-width="4"/><circle r="7" fill="#8fb8ec"/></g></g><g class="rr-em-ball"><circle cx="62" cy="66" r="22" fill="url(#${id}b)" stroke="#0d1b3a" stroke-width="5"/><ellipse cx="54" cy="57" rx="7" ry="4.5" fill="#fff" opacity=".85"/></g></svg>`;
}

/**
 * The emblem split into two stacked SVGs (same 100×100 frame as `emblemSvg`)
 * so the gear can rotate on its own compositor layer. Gear centre is at
 * 46% / 44% of the frame.
 */
export function emblemLayersSvg(size = 64): { gear: string; ball: string } {
  const id = `rrEm${++uid}`;
  const open = `<svg viewBox="0 0 100 100" width="${size}" height="${size}" focusable="false" aria-hidden="true">`;
  return {
    gear: `${open}<defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb8ec"/><stop offset="1" stop-color="#3d6fb3"/></linearGradient></defs><g transform="translate(46 44)"><path d="M-7-40h14l2.4 9.6 8.9 3.7 8.5-5.1 9.9 9.9-5.1 8.5 3.7 8.9L45-7V7l-9.6 2.4-3.7 8.9 5.1 8.5-9.9 9.9-8.5-5.1-8.9 3.7L7 45H-7l-2.4-9.6-8.9-3.7-8.5 5.1-9.9-9.9 5.1-8.5-3.7-8.9L-45 7V-7l9.6-2.4 3.7-8.9-5.1-8.5 9.9-9.9 8.5 5.1 8.9-3.7Z" transform="scale(.86)" fill="url(#${id}g)" stroke="#0d1b3a" stroke-width="5" stroke-linejoin="round"/><circle r="16" fill="#1c3561" stroke="#0d1b3a" stroke-width="4"/><circle r="7" fill="#8fb8ec"/></g></svg>`,
    ball: `${open}<defs><radialGradient id="${id}b" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff9aa0"/><stop offset=".35" stop-color="#f0444d"/><stop offset="1" stop-color="#9c0f1a"/></radialGradient></defs><circle cx="62" cy="66" r="22" fill="url(#${id}b)" stroke="#0d1b3a" stroke-width="5"/><ellipse cx="54" cy="57" rx="7" ry="4.5" fill="#fff" opacity=".85"/></svg>`,
  };
}

export function wordmarkSvg(): string {
  const id = `rrWm${++uid}`;
  const text = 'RUBE RELAY';
  const font = `font-family="'Arial Rounded MT Bold','Arial Black','Segoe UI Black','Helvetica Neue',Arial,sans-serif" font-weight="900" font-size="92" text-anchor="middle" textLength="560" lengthAdjust="spacingAndGlyphs"`;
  return `<svg class="rr-wordmark" viewBox="0 0 600 120" focusable="false" role="img" aria-label="Rube Relay"><defs><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset=".45" stop-color="#ffb52e"/><stop offset="1" stop-color="#ff7a12"/></linearGradient></defs><text x="300" y="104" ${font} fill="#07112a" stroke="#07112a" stroke-width="18" stroke-linejoin="round">${text}</text><text x="300" y="96" ${font} fill="#0d1b3a" stroke="#0d1b3a" stroke-width="16" stroke-linejoin="round">${text}</text><text x="300" y="96" ${font} fill="url(#${id}f)" stroke="#5a2a00" stroke-width="2" stroke-linejoin="round">${text}</text><text x="300" y="96" ${font} fill="none" stroke="#fff3b8" stroke-width="1.2" opacity=".55" transform="translate(-1.5 -2)">${text}</text></svg>`;
}

/** Faint engineering sketch for the hero and splash backgrounds. */
export function blueprintSketchSvg(): string {
  const gear = (cx: number, cy: number, r: number) =>
    `<g transform="translate(${cx} ${cy})"><circle r="${r}" stroke-dasharray="${(r * 0.32).toFixed(1)} ${(r * 0.22).toFixed(1)}" stroke-width="${(r * 0.28).toFixed(1)}" opacity=".7"/><circle r="${(r * 0.72).toFixed(1)}"/><circle r="${(r * 0.25).toFixed(1)}"/></g>`;
  return `<svg class="rr-sketch" viewBox="0 0 1600 160" preserveAspectRatio="xMidYMid slice" focusable="false" aria-hidden="true"><defs><pattern id="rrSkGrid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0v24" fill="none" stroke="#7fb0ff" stroke-opacity=".10" stroke-width="1"/></pattern></defs><rect width="1600" height="160" fill="url(#rrSkGrid)"/><g fill="none" stroke="#9cc4ff" stroke-opacity=".22" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${gear(
    1440,
    100,
    34
  )}${gear(140, 40, 22)}<path d="M30 130l60-60 40 40 50-70"/><path d="M30 118h120M42 112v12M66 112v12M90 112v12M114 112v12M138 112v12"/><rect x="1500" y="22" width="80" height="96" rx="4"/><path d="M1512 44h56M1512 62h40M1512 80h48M1540 96l20 14"/><path d="M880 120l60-50 40 18 50-50"/><path d="M1012 34l18 4-8 16"/><path d="M890 136h120M900 136v-50M940 136v-30M980 136v-60"/><circle cx="1240" cy="36" r="10"/><path d="M1230 36h-60M1176 30l-8 6 8 6"/><path d="M330 22c40 0 60 30 100 30"/><path d="M424 44l8 8-11 3"/></g></svg>`;
}
