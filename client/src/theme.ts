/**
 * Тема оформления: светлая, тёмная или как в системе. Выбор хранится в браузере; применяется до
 * отрисовки (импорт в main.tsx первым), чтобы страница не мигала светлой.
 */
export type Theme = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'ap:theme';
const query = () => window.matchMedia('(prefers-color-scheme: dark)');

export const getTheme = (): Theme => {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
};

/** Тема, которая действует сейчас (с учётом настройки системы). */
export const effectiveTheme = (theme = getTheme()): 'light' | 'dark' =>
  theme === 'system' ? (query().matches ? 'dark' : 'light') : theme;

export const applyTheme = (theme = getTheme()) => {
  document.documentElement.dataset.theme = effectiveTheme(theme);
};

export const setTheme = (theme: Theme) => {
  try {
    if (theme === 'system') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Хранилище недоступно: тема действует до перезагрузки.
  }
  applyTheme(theme);
  window.dispatchEvent(new Event('ap:theme'));
};

applyTheme();
query().addEventListener('change', () => {
  if (getTheme() === 'system') applyTheme();
});
