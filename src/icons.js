// Menu icons. They are fixed strings written here, never user text.

const ICONS = {
  sell: '<path d="M4 10h16l-1.6 9a1.5 1.5 0 0 1-1.5 1.2H7.1a1.5 1.5 0 0 1-1.5-1.2zM8 10l3-6M16 10l-3-6M10 13.5v3.5M14 13.5v3.5"/>',
  utang: '<path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6zM6 3.5v17M3.8 8H6M3.8 12H6M3.8 16H6M9.5 8.5H15M9.5 12H15M9.5 15.5h3"/>',
  stock: '<path d="M4 8l8-4.5 8 4.5v8l-8 4.5-8-4.5zM4 8l8 4.5L20 8M12 12.5v8"/>',
  reports: '<path d="M4 20h16M6.5 20v-6M12 20V5M17.5 20v-9.5"/>',
};

export function icon(name) {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="icon" aria-hidden="true">${ICONS[name]}</svg>`,
    'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}
