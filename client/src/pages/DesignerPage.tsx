import { Box } from 'lucide-react';
import { Link } from 'react-router';
import { LoadState, type PageInfo } from '../components/states';
import { useResource } from '../components/useResource';
import { STATUSES, type Project } from '../features/projects/model';
import { t } from '../i18n';

/** Вход в 3D-редактор: выбор проекта, с комнатой которого работать. */
export const DesignerPage = () => {
  const list = useResource<{ items: Project[]; pageInfo: PageInfo }>('/projects?limit=24');
  return (
    <div className="page">
      <h1>Room Designer</h1>
      <p className="hint">{t('Выберите проект, чтобы открыть его комнату в 3D.')}</p>
      <LoadState {...list} />
      {list.data?.items.length === 0 && (
        <p className="empty">
          {t('Проектов пока нет.')} <Link to="/projects">{t('Создать проект')}</Link>
        </p>
      )}
      <ul className="grid cards">
        {list.data?.items.map((project) => (
          <li key={project.id}>
            <Link to={`/projects/${project.id}/studio`} className="product">
              <span className="noimage">
                <Box size={36} aria-hidden="true" />
              </span>
              <strong>{project.name}</strong>
              <span className="hint">{project.customer.name}</span>
              <span className="badge self-start">{STATUSES[project.status]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};
