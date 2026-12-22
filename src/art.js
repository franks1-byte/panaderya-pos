// Drawings used in the app. They are fixed strings written here, never user text.

const CRUST = '#d9873a';
const LIGHT = '#f1b45f';
const DARK = '#a4561c';
const CHEESE = '#fff0b8';

const BREADS = {
  pandesal: `
    <ellipse cx="60" cy="52" rx="46" ry="30" fill="${CRUST}"/>
    <ellipse cx="58" cy="46" rx="40" ry="22" fill="${LIGHT}"/>
    <path d="M24 50q36-16 72-2" stroke="${DARK}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <g fill="${CHEESE}"><circle cx="42" cy="36" r="2.2"/><circle cx="56" cy="32" r="2.2"/><circle cx="72" cy="35" r="2.2"/><circle cx="50" cy="60" r="2.2"/><circle cx="66" cy="58" r="2.2"/><circle cx="82" cy="60" r="2.2"/><circle cx="35" cy="60" r="2.2"/></g>`,
  buttercup: `
    <path d="M30 46h60l-8 34a5 5 0 0 1-5 4H43a5 5 0 0 1-5-4z" fill="#d9503f"/>
    <path d="M42 48l4 36M54 48l2 36M66 48l-2 36M78 48l-4 36" stroke="#f3a79b" stroke-width="3"/>
    <path d="M22 44c0-20 18-34 38-34s38 14 38 34c0 6-5 8-9 8H31c-4 0-9-2-9-8z" fill="${CRUST}"/>
    <path d="M30 38c2-14 16-22 30-22s28 8 30 22c-10 6-50 6-60 0z" fill="${LIGHT}"/>
    <rect x="50" y="20" width="20" height="13" rx="3" fill="#ffe36e" transform="rotate(-8 60 26)"/>`,
  spanish: `
    <path d="M12 56c4-24 26-36 48-36s44 12 48 36c1 8-8 10-14 6-20-12-48-12-68 0-6 4-15 2-14-6z" fill="${CRUST}"/>
    <path d="M22 48c8-14 22-20 38-20s30 6 38 20c-22-14-54-14-76 0z" fill="${LIGHT}"/>
    <path d="M40 27c-4 8-5 17-3 27M58 24c-2 9-2 17 0 27M77 26c4 8 6 17 5 27" stroke="${DARK}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  ensaymada: `
    <ellipse cx="60" cy="54" rx="46" ry="29" fill="${CRUST}"/>
    <ellipse cx="60" cy="48" rx="42" ry="24" fill="${LIGHT}"/>
    <path d="M60 48c0-5 10-5 10 1s-20 8-22-1 14-15 26-11 14 20-6 24-38-4-36-18 24-20 38-18" stroke="${DARK}" stroke-width="4" fill="none" stroke-linecap="round"/>
    <g stroke="${CHEESE}" stroke-width="4" stroke-linecap="round"><path d="M40 32l8 4M58 28l7-2M78 34l5 6M36 52l7-3M54 40l7 3M72 52l7-3M58 62l8 1M44 62l5-4M86 50l2 6"/></g>`,
  monay: `
    <ellipse cx="60" cy="50" rx="42" ry="33" fill="${CRUST}"/>
    <ellipse cx="60" cy="44" rx="37" ry="26" fill="${LIGHT}"/>
    <path d="M60 20c-6 16-6 38 0 60" stroke="${DARK}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
  cheese: `
    <path d="M16 60c0-26 18-42 44-42s44 16 44 42c0 12-10 18-20 18H36c-10 0-20-6-20-18z" fill="${CRUST}"/>
    <path d="M24 52c2-18 16-28 36-28s34 10 36 28c-18 10-54 10-72 0z" fill="${LIGHT}"/>
    <g fill="#ffd84d"><rect x="38" y="32" width="11" height="9" rx="2" transform="rotate(-14 43 36)"/><rect x="58" y="27" width="11" height="9" rx="2" transform="rotate(10 63 31)"/><rect x="74" y="38" width="11" height="9" rx="2" transform="rotate(-8 79 42)"/><rect x="52" y="44" width="11" height="9" rx="2" transform="rotate(16 57 48)"/></g>`,
  coco: `
    <ellipse cx="60" cy="54" rx="45" ry="28" fill="${DARK}"/>
    <ellipse cx="60" cy="48" rx="45" ry="27" fill="${CRUST}"/>
    <ellipse cx="60" cy="45" rx="36" ry="19" fill="${LIGHT}"/>
    <g fill="${DARK}"><circle cx="46" cy="42" r="2.6"/><circle cx="55" cy="42" r="2.6"/><circle cx="64" cy="42" r="2.6"/><circle cx="73" cy="42" r="2.6"/><circle cx="50" cy="50" r="2.6"/><circle cx="60" cy="50" r="2.6"/><circle cx="69" cy="50" r="2.6"/></g>`,
  kababayan: `
    <path d="M34 56h52l-7 22a5 5 0 0 1-5 4H46a5 5 0 0 1-5-4z" fill="${DARK}"/>
    <path d="M12 58c10-6 22-18 32-34 7-11 25-11 32 0 10 16 22 28 32 34 5 4 0 9-6 9H18c-6 0-11-5-6-9z" fill="${CRUST}"/>
    <path d="M30 52c8-7 14-15 20-25 5-7 15-7 20 0 4 7 8 13 13 18-14 9-36 11-53 7z" fill="${LIGHT}"/>`,
  loaf: `
    <path d="M14 40c0-14 12-20 24-20h44c12 0 24 6 24 20 0 6-3 9-6 11v22a7 7 0 0 1-7 7H27a7 7 0 0 1-7-7V51c-3-2-6-5-6-11z" fill="${CRUST}"/>
    <path d="M22 39c0-8 8-12 17-12h42c9 0 17 4 17 12-18 8-58 8-76 0z" fill="${LIGHT}"/>
    <path d="M42 30l-6 12M62 29l-6 14M82 30l-6 12" stroke="${DARK}" stroke-width="4" stroke-linecap="round"/>`,
};

const ICONS = {
  sell: '<path d="M4 10h16l-1.6 9a1.5 1.5 0 0 1-1.5 1.2H7.1a1.5 1.5 0 0 1-1.5-1.2zM8 10l3-6M16 10l-3-6M10 13.5v3.5M14 13.5v3.5"/>',
  utang: '<path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6zM6 3.5v17M3.8 8H6M3.8 12H6M3.8 16H6M9.5 8.5H15M9.5 12H15M9.5 15.5h3"/>',
  stock: '<path d="M3 17.5h18M5 17.5v2.5M19 17.5v2.5M5 14c0-3 1.5-5 3.5-5s3.5 2 3.5 5zM12 14c0-3 1.5-5 3.5-5s3.5 2 3.5 5z"/>',
  reports: '<path d="M4 20h16M6.5 20v-6M12 20V5M17.5 20v-9.5"/>',
};

function svg(viewBox, className, content) {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" class="${className}" aria-hidden="true">${content}</svg>`,
    'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}

export const icon = (name) => svg('0 0 24 24', 'icon', ICONS[name]);

const WORDS = [
  [/pan\s?de\s?sal/, 'pandesal'], [/butter|cup|muffin/, 'buttercup'], [/spanish|roll/, 'spanish'],
  [/ensa[iy]mada|cinnamon/, 'ensaymada'], [/monay|putok|pinagong/, 'monay'], [/coco|bukayo|hopia/, 'coco'],
  [/kababayan/, 'kababayan'], [/loaf|tasty|slice/, 'loaf'], [/cheese|keso/, 'cheese'],
];

/** Picks a drawing from the bread's name. Unknown breads get a plain bun. */
export function breadArt(name) {
  const text = name.toLowerCase();
  const [, kind] = WORDS.find(([pattern]) => pattern.test(text)) ?? [null, 'pandesal'];
  return svg('6 6 108 84', 'bread', BREADS[kind]);
}
