import { LANGUAGES, language, setLanguage, t, type Language } from '../../i18n';
import { useState } from 'react';
import { getTheme, setTheme, type Theme } from '../../theme';
import { resetTips } from '../../components/Tip';
import { useToast } from '../../components/toast';
import { getProjectsView, setProjectsView } from '../projects/view';

export const InterfacePage = () => {
  const notify = useToast();
  const [view, setView] = useState(getProjectsView);
  const [theme, setThemeState] = useState<Theme>(getTheme);

  return (
    <section>
      <h2>{t('Интерфейс')}</h2>
      <div className="card">
        <div className="field">
          <label htmlFor="view">{t('Проекты показывать')}</label>
          <select
            id="view"
            value={view}
            onChange={(e) => {
              const next = e.target.value === 'table' ? 'table' : 'grid';
              setProjectsView(next);
              setView(next);
              notify(t('Настройка сохранена в этом браузере'));
            }}
          >
            <option value="grid">{t('Карточками')}</option>
            <option value="table">{t('Таблицей')}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="theme">{t('Тема оформления')}</label>
          <select
            id="theme"
            value={theme}
            onChange={(e) => {
              const next =
                e.target.value === 'dark'
                  ? 'dark'
                  : e.target.value === 'light'
                    ? 'light'
                    : 'system';
              setTheme(next);
              setThemeState(next);
            }}
          >
            <option value="system">{t('Как в системе')}</option>
            <option value="light">{t('Светлая')}</option>
            <option value="dark">{t('Тёмная')}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="language">{t('Язык')}</label>
          <select
            id="language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} lang={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <p>
          <button
            type="button"
            onClick={() => {
              resetTips();
              notify(t('Подсказки включены снова'));
            }}
          >
            {t('Показать подсказки заново')}
          </button>
        </p>
        <p className="hint">{t('Эти параметры хранятся только в этом браузере.')}</p>
      </div>
    </section>
  );
};
