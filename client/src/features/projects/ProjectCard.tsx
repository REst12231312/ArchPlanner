import { Archive, ArchiveRestore, Box, Copy, Pencil } from 'lucide-react';
import { Link } from 'react-router';
import { locale, t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import { STATUSES, type ProjectListItem } from './model';
import { RoomPreview } from './RoomPreview';
import type { ProjectActions } from './useProjectActions';

export const StatusBadge = ({ status }: { status: ProjectListItem['status'] }) => (
  <span className={`badge status-${status}`}>{STATUSES[status]}</span>
);

export const ProjectButtons = (props: { project: ProjectListItem; actions: ProjectActions }) => {
  const { project, actions } = props;
  const archived = Boolean(project.archivedAt);
  const buttons = [
    !archived && [t('Переименовать'), Pencil, () => actions.rename(project)],
    [t('Дублировать'), Copy, () => actions.duplicate(project)],
    archived
      ? [t('Восстановить'), ArchiveRestore, () => actions.restore(project)]
      : [t('В архив'), Archive, () => actions.archive(project)],
  ].filter(Boolean) as [string, typeof Copy, () => void][];

  return (
    <span className="icon-actions">
      {buttons.map(([label, Icon, onClick]) => (
        <button
          key={label}
          type="button"
          aria-label={`${label}: ${project.name}`}
          title={label}
          disabled={actions.busy}
          onClick={onClick}
        >
          <Icon size={15} />
        </button>
      ))}
    </span>
  );
};

export const ProjectCard = (props: { project: ProjectListItem; actions?: ProjectActions }) => {
  const { project, actions } = props;
  const { summary } = project;
  return (
    <li className="project-card">
      <RoomPreview summary={summary} />
      <div className="body">
        <StatusBadge status={project.status} />
        <h3>
          {/* Ссылка растянута на всю карточку, кнопки лежат поверх неё. */}
          <Link to={`/projects/${project.id}`} className="stretched">
            {project.name}
          </Link>
        </h3>
        <p className="hint">{project.customer.name}</p>
        <p className="material-line">{summary.material?.name ?? t('Покрытие не выбрано')}</p>
        <p className="amount">
          {summary.amountMinor === null ? '—' : formatMoney(summary.amountMinor)}
          {summary.amountFrom && (
            <small>{summary.amountFrom === 'quote' ? t('предложение') : t('смета')}</small>
          )}
        </p>
      </div>
      <footer>
        <span className="hint">{new Date(project.updatedAt).toLocaleDateString(locale)}</span>
        <span className="card-tools">
          {summary.room && (
            <Link
              to={`/projects/${project.id}/studio`}
              aria-label={`Room Designer: ${project.name}`}
              title="Room Designer"
            >
              <Box size={16} />
            </Link>
          )}
          {actions && <ProjectButtons project={project} actions={actions} />}
        </span>
      </footer>
    </li>
  );
};
