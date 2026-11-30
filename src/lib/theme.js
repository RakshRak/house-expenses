// Theme choice: 'system' follows the OS; 'light' / 'dark' pin it. Stored per device.
const KEY = 'hx.theme';

export const getTheme = () => localStorage.getItem(KEY) || 'system';

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
  localStorage.setItem(KEY, theme);
}
