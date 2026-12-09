import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { effectiveTheme, setTheme } from '../theme';

/** Быстрое переключение светлой и тёмной темы; полный выбор (в том числе «как в системе») — в настройках. */
export const ThemeToggle = () => {
  const [current, setCurrent] = useState(effectiveTheme);
  useEffect(() => {
    const sync = () => setCurrent(effectiveTheme());
    window.addEventListener('ap:theme', sync);
    return () => window.removeEventListener('ap:theme', sync);
  }, []);
  const dark = current === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={dark ? t('Включить светлую тему') : t('Включить тёмную тему')}
      title={dark ? t('Светлая тема') : t('Тёмная тема')}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
};
