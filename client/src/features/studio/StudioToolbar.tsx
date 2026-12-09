import {
  ArrowLeft,
  Calculator,
  Eye,
  FileText,
  PanelLeft,
  PanelRight,
  Redo2,
  Save,
  Undo2,
} from 'lucide-react';
import { Link } from 'react-router';
import { t } from '../../i18n';
import type { SaveState } from './autosave';
import type { Studio } from './useStudio';

const STATE_LABELS: Record<SaveState, string> = {
  saved: t('Сохранено'),
  dirty: t('Несохранённые изменения'),
  saving: t('Сохраняется…'),
  error: t('Ошибка сохранения'),
  conflict: t('Конфликт версий'),
};

export const StudioToolbar = (props: {
  project: { id: string; name: string };
  studio: Studio;
  readOnly: boolean;
  locked: boolean;
  panels: { left: boolean; right: boolean };
  onTogglePanel: (panel: 'left' | 'right') => void;
  onPresent: () => void;
  onLeave: (screen: 'estimate' | 'quote') => void;
}) => {
  const { project, studio, readOnly, locked, panels } = props;
  const cannotLeave = studio.draft !== null || studio.invalid || studio.state === 'conflict';

  return (
    <header className="toolbar">
      <Link to={`/projects/${project.id}`} className="back">
        <ArrowLeft size={16} aria-hidden="true" />
        {project.name}
      </Link>
      <span role="status" className={`save-state ${studio.state}`}>
        {readOnly ? t('Проект в архиве: только просмотр') : STATE_LABELS[studio.state]}
      </span>

      <div className="tool-group">
        <button
          type="button"
          aria-label={t('Отменить')}
          title={t('Отменить (Ctrl+Z)')}
          disabled={locked || !studio.canUndo}
          onClick={studio.undo}
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          aria-label={t('Вернуть отменённое')}
          title={t('Вернуть (Ctrl+Y)')}
          disabled={locked || !studio.canRedo}
          onClick={studio.redo}
        >
          <Redo2 size={16} />
        </button>
        <button
          type="button"
          disabled={locked || studio.invalid || studio.state === 'saving'}
          onClick={studio.save}
        >
          <Save size={16} aria-hidden="true" />
          <span className="btn-label">{t('Сохранить')}</span>
        </button>
      </div>

      <div className="tool-group">
        <button
          type="button"
          aria-label={t('Панель покрытий')}
          title={t('Панель покрытий')}
          aria-pressed={panels.left}
          onClick={() => props.onTogglePanel('left')}
        >
          <PanelLeft size={16} />
        </button>
        <button
          type="button"
          aria-label={t('Панель параметров')}
          title={t('Панель параметров')}
          aria-pressed={panels.right}
          onClick={() => props.onTogglePanel('right')}
        >
          <PanelRight size={16} />
        </button>
        <button type="button" onClick={props.onPresent}>
          <Eye size={16} aria-hidden="true" />
          <span className="btn-label">{t('Показ клиенту')}</span>
        </button>
      </div>

      <div className="tool-group">
        <button type="button" disabled={cannotLeave} onClick={() => props.onLeave('estimate')}>
          <Calculator size={16} aria-hidden="true" />
          <span className="btn-label">{t('Смета')}</span>
        </button>
        <button
          type="button"
          className="accent"
          disabled={cannotLeave}
          onClick={() => props.onLeave('quote')}
        >
          <FileText size={16} aria-hidden="true" />
          <span className="btn-label">{t('Создать PDF')}</span>
        </button>
      </div>
    </header>
  );
};
