import { hasKazakh, language, setLanguage, t } from '../../i18n';
import { useState } from 'react';
import { resetTips } from '../../components/Tip';
import { useToast } from '../../components/toast';
import { getProjectsView, setProjectsView } from '../projects/view';

export const InterfacePage = () => {
  const notify = useToast();
  const [view, setView] = useState(getProjectsView);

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
        {hasKazakh && (
          <div className="field">
            <label htmlFor="language">{t('Язык')}</label>
            <select
              id="language"
              value={language}
              onChange={(e) => setLanguage(e.target.value === 'kk' ? 'kk' : 'ru')}
            >
              <option value="ru">{t('Русский')}</option>
              <option value="kk">{t('Қазақша')}</option>
            </select>
          </div>
        )}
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
