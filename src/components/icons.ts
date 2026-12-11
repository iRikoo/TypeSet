// Minimal line icons (24×24, stroke = currentColor), in an SF Symbols spirit.
const svg = (d: string) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`

export const icons = {
  select: svg('<path d="M5 3l14 8-6.2 1.6L10 19z"/>'),
  fixText: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  addText: svg('<path d="M5 6V4h12v2"/><path d="M11 4v15"/><path d="M8.5 19h5"/><path d="M19 14v6M16 17h6"/>'),
  sign: svg('<path d="M3 17c3-1 4.5-9 7-9 2 0-1 9 1.5 9 1.8 0 2.7-4 4.5-4 1.2 0 1.2 2 3 2"/><path d="M3 21h18"/>'),
  erase: svg('<path d="M8.5 20H20"/><path d="M4.6 15.6l9.9-9.9a2 2 0 012.8 0l2.5 2.5a2 2 0 010 2.8L12 18.8a4 4 0 01-2.8 1.2H8.5l-3.9-3.9a.9.9 0 010-1.3z"/><path d="M9 11l5.5 5.5"/>'),
  undo: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/>'),
  redo: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/>'),
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  next: svg('<path d="M9 18l6-6-6-6"/>'),
  download: svg('<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>'),
  trash: svg('<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>'),
  doc: svg('<path d="M14 3H6.5A1.5 1.5 0 005 4.5v15A1.5 1.5 0 006.5 21h11a1.5 1.5 0 001.5-1.5V8z"/><path d="M14 3v5h5"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>'),
  grip: svg('<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  minus: svg('<path d="M6 12h12"/>'),
  plus: svg('<path d="M12 6v12M6 12h12"/>'),
}
