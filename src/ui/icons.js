const s = (d, f = 'none') => `<svg viewBox="0 0 24 24" fill="${f}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const icon = {
  friends: s('<circle cx="9" cy="8" r="3.4"/><path d="M2.500 20c.4-4 3-6 6.500-6s6.100 2 6.500 6"/><path d="M15.500 5a3.200 3.200 0 0 1 0 6.200M18 14.500c2.200.8 3.300 2.700 3.500 5.500"/>'),
  chat: s('<path d="M4 5h16v11h-8l-5 4v-4H4z"/><path d="M8.500 10.500h.01M12 10.500h.01M15.500 10.500h.01"/>'),
  book: s('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21a2 2 0 0 0 2 0h13"/><path d="M9 8h6M9 12h4"/>'),
  map: s('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  chart: s('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
  gear: s('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
  note: s('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>'),
  drop: s('<path d="M12 3c4 5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.500 11 8 8 12 3z"/><path d="M9 15a3 3 0 0 0 3 3"/>'),
  acid: s('<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.500 15h9"/>'),
  alkali: s('<path d="M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9z"/><path d="M12 12v7a2 2 0 0 0 4 0"/>'),
  heat: s('<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.500 1 2 2 2 1-2-.5-4 1-8z"/><path d="M7 21h10"/>'),
  sword: s('<path d="M20 4 9 15M6 12l6 6M4 20l3-3"/><path d="M20 4l-1 5-8 8"/>'),
  jump: s('<path d="M12 20V6M6 11l6-6 6 6"/>'),
  run: s('<path d="M5 6l6 6-6 6M12 6l6 6-6 6"/>'),
  swap: s('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'),
};
/** Lili, the guide: a butterfly made of two strips of litmus paper. */
export const lili = (c = '#8f4fb5') => `<svg viewBox="0 0 46 46" aria-hidden="true"><path d="M22 22C16 8 5 7 5 16c0 6 6 9 17 8zM24 22c6-14 17-15 17-6 0 6-6 9-17 8z" fill="${c}" stroke="#1f2a29" stroke-width="2"/><path d="M22 25c-7 0-12 4-10 9 2 4 8 1 11-6zM24 25c7 0 12 4 10 9-2 4-8 1-11-6z" fill="${c}" stroke="#1f2a29" stroke-width="2" opacity=".82"/><rect x="20.500" y="14" width="5" height="19" rx="2.500" fill="#fffdf4" stroke="#1f2a29" stroke-width="2"/><path d="M21 14c-1-4-3-5-5-5M25 14c1-4 3-5 5-5" fill="none" stroke="#1f2a29" stroke-width="2"/></svg>`;
