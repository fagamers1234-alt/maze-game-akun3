// themes.js — one colour theme per level, so each maze reads differently.
// Level 1 dawn cyan, level 2 dusk violet, level 3 midnight emerald.
// The renderer and the page chrome both read the active theme.

export const LEVEL_THEMES = [
  {
    name: 'Cahaya Pagi',
    wall: '#37f2ff',
    wallSoft: '#1b7f9e',
    glow: '#37f2ff',
    floor: 'rgba(55, 242, 255, 0.07)',
    player: '#c8fff0',
    playerGlow: '#7dffd4',
    accent: '#ffd23f',
  },
  {
    name: 'Cahaya Senja',
    wall: '#c77dff',
    wallSoft: '#7b2fbe',
    glow: '#e0aaff',
    floor: 'rgba(199, 125, 255, 0.07)',
    player: '#ffe3f6',
    playerGlow: '#ff6ec7',
    accent: '#ffb347',
  },
  {
    name: 'Cahaya Tengah Malam',
    wall: '#4dff9d',
    wallSoft: '#1d7a4a',
    glow: '#4dff9d',
    floor: 'rgba(77, 255, 157, 0.07)',
    player: '#eafff1',
    playerGlow: '#4dff9d',
    accent: '#ffd23f',
  },
];

export function themeForLevel(index) {
  return LEVEL_THEMES[Math.max(0, Math.min(LEVEL_THEMES.length - 1, index))];
}
