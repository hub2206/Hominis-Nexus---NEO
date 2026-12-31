const icons = {
  search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="M16 16l5 5"/>',
  book:'<path d="M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14"/>',
  bookmark:'<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  moon:'<path d="M20 14a9 9 0 0 1-10-11 9.3 9.3 0 1 0 10 11Z"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5"/>',
  arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  left:'<path d="M21 12H4m7-7-7 7 7 7"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  close:'<path d="M5 5l14 14M19 5 5 19"/>',
  menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  up:'<path d="M12 21V4m-7 7 7-7 7 7"/>',
  star:'<path stroke="none" fill="currentColor" d="m12 0 1.6 9 5.9-4.5-4.5 5.9 9 1.6-9 1.6 4.5 5.9-5.9-4.5L12 24l-1.6-9-5.9 4.5L9 13.6 0 12l9-1.6-4.5-5.9L10.4 9Z"/>'
}
export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>'
}
