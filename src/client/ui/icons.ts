/** Static, trusted inline SVG icons (24×24, currentColor unless noted). */

const s = (body: string, extra = '') =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false" ${extra}>${body}</svg>`;

export const ICONS = {
  gamepad: s(
    '<path d="M6.5 7h11a4.5 4.5 0 0 1 4.4 5.4l-.9 4.4a2.6 2.6 0 0 1-4.5 1.2L14.8 16H9.2l-1.7 2a2.6 2.6 0 0 1-4.5-1.2l-.9-4.4A4.5 4.5 0 0 1 6.5 7Z" fill="currentColor" fill-opacity=".18"/><path d="M7.5 10v4M5.5 12h4"/><circle cx="16" cy="11" r=".9" fill="currentColor"/><circle cx="18" cy="13" r=".9" fill="currentColor"/>'
  ),
  wrench: s(
    '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" fill="currentColor" fill-opacity=".18"/>'
  ),
  calendar: s(
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="currentColor" fill-opacity=".18"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01" stroke-width="2.6"/>'
  ),
  trophy: s(
    '<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" fill="currentColor" fill-opacity=".18"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v3M8 21h8M9 17h6v4H9z"/>'
  ),
  play: '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" fill="currentColor"/></svg>',
  reset: s('<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v5h5"/>'),
  fast: '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false"><path d="M2.5 6.2v11.6a.8.8 0 0 0 1.3.6l7.4-5.8a.8.8 0 0 0 0-1.2L3.8 5.6a.8.8 0 0 0-1.3.6Zm10 0v11.6a.8.8 0 0 0 1.3.6l7.4-5.8a.8.8 0 0 0 0-1.2l-7.4-5.8a.8.8 0 0 0-1.3.6Z" fill="currentColor"/></svg>',
  rotateLeft: s('<path d="M4 4v5h5"/><path d="M4.6 9A8 8 0 1 1 6 16.6"/>'),
  rotateRight: s('<path d="M20 4v5h-5"/><path d="M19.4 9A8 8 0 1 0 18 16.6"/>'),
  flip: s('<path d="M12 3v18" stroke-dasharray="2 3"/><path d="M9 7 4 17h5V7ZM15 7l5 10h-5V7Z" fill="currentColor" fill-opacity=".2"/>'),
  longer: s('<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>'),
  shorter: s('<path d="M3 12h6M15 12h6M6 8l4 4-4 4M18 8l-4 4 4 4"/>'),
  trash: s('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>'),
  undo: s('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  redo: s('<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
  grid: s('<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>'),
  soundOn: s('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" fill-opacity=".2"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  soundOff: s('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" fill-opacity=".2"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
  settings: s(
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'
  ),
  help: s('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.3-2.5 3.9M12 17h.01" />'),
  close: s('<path d="M6 6l12 12M18 6 6 18"/>'),
  dots: s('<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>'),
  users: s('<circle cx="9" cy="8" r="3.2" fill="currentColor" fill-opacity=".2"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14.2a5 5 0 0 1 5.5 5.3"/>'),
  user: s('<circle cx="12" cy="8.5" r="3.8" fill="currentColor" fill-opacity=".2"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>'),
  shield: s('<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Z" fill="currentColor" fill-opacity=".18"/><path d="m9 12 2 2 4-4"/>'),
  check: s('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 'stroke-width="3"'),
  clock: s('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  save: s('<path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1Z" fill="currentColor" fill-opacity=".16"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'),
  folder: s('<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" fill="currentColor" fill-opacity=".16"/>'),
  plus: s('<path d="M12 5v14M5 12h14"/>'),
  minus: s('<path d="M5 12h14"/>'),
  upload: s('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/>'),
  remix: s('<path d="M4 7h11l-3-3M20 17H9l3 3"/><path d="M4 7v3M20 17v-3"/>'),
  arrowRight: s('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  phoneRotate: s('<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M2.5 13.5a9 9 0 0 0 5 6.5M21.5 10.5a9 9 0 0 0-5-6.5"/>'),
  flame:
    '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false"><defs><linearGradient id="rrFlameG" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff5a1f"/><stop offset=".6" stop-color="#ffa928"/><stop offset="1" stop-color="#ffd34d"/></linearGradient></defs><path d="M12.4 1.8c.6 3.3-1.2 5-2.7 6.6C8 10.2 6 12 6 15.3A6 6 0 0 0 12 21.5a6 6 0 0 0 6-6.2c0-2.6-1.3-4.2-2.2-5.2-.2 1.6-.9 2.6-2 3.2.7-3.9-.2-8.2-1.4-11.5Z" fill="url(#rrFlameG)"/><path d="M12 21.5a3 3 0 0 1-3-3.1c0-1.9 1.6-2.7 2.3-4.4.9 1.2 3.7 2.4 3.7 4.5a3 3 0 0 1-3 3Z" fill="#ffe7a0"/></svg>',
  star: '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false"><path d="m12 2.6 2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.1l-5.7 3.1 1.2-6.4L2.8 9.3l6.4-.8Z" fill="#ffd34d" stroke="#b86a00" stroke-width="1.4" stroke-linejoin="round"/></svg>',
  calendarBadge:
    '<svg viewBox="0 0 32 32" width="32" height="32" focusable="false"><circle cx="16" cy="16" r="15" fill="#ffa928" stroke="#b05f00" stroke-width="2"/><rect x="8.5" y="9.5" width="15" height="14" rx="2.5" fill="#fff6e2" stroke="#6b3a00" stroke-width="1.6"/><path d="M8.5 13.5h15" stroke="#6b3a00" stroke-width="1.6"/><path d="M12 7.5v4M20 7.5v4" stroke="#6b3a00" stroke-width="1.8" stroke-linecap="round"/><g fill="#e0522c"><rect x="11" y="15.5" width="2.4" height="2.2" rx=".5"/><rect x="14.8" y="15.5" width="2.4" height="2.2" rx=".5"/><rect x="18.6" y="15.5" width="2.4" height="2.2" rx=".5"/><rect x="11" y="19" width="2.4" height="2.2" rx=".5"/><rect x="14.8" y="19" width="2.4" height="2.2" rx=".5"/></g></svg>',
  wrenchBadge:
    '<svg viewBox="0 0 32 32" width="32" height="32" focusable="false"><circle cx="16" cy="16" r="15" fill="#48e4d2" stroke="#1d8f86" stroke-width="2"/><g transform="translate(5.2 5.2) scale(.9)"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" fill="#0b2a3a"/></g></svg>',
  puzzleBadge:
    '<svg viewBox="0 0 32 32" width="32" height="32" focusable="false"><circle cx="16" cy="16" r="15" fill="#7fb0ff" stroke="#3a5f9e" stroke-width="2"/><circle cx="16" cy="16" r="5.5" fill="#f0444d" stroke="#7d1018" stroke-width="1.6"/><circle cx="14.2" cy="14.2" r="1.6" fill="#ffd0d3"/></svg>',
} as const;
