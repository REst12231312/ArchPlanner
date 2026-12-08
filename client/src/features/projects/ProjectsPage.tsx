import { LayoutGrid, Plus, Rows3 } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Dialog } from '../../components/Dialog';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useDebounced } from '../../components/useDebounced';
import { useResource } from '../../components/useResource';
import { t } from '../../i18n';
import { STATUSES, type ProjectListItem } from './model';
import { NewProjectForm } from './NewProjectForm';
import { ProjectCard } from './ProjectCard';
import { ProjectTable } from './ProjectTable';
import { useProjectActions } from './useProjectActions';

const VIEW_KEY = 'ap:projects-view';

const savedView = () => (localStorage.getItem(VIEW_KEY) === 'table' ? 'table' : 'grid');

export const ProjectsPage = () => {
  const [search, setSearch] = useSearchParams();
  const [filters, setFilters] = useState({
    query: '',
    status: 'all',
    archived: 'false',
    sort: 'updated',
  });
  const [page, setPage] = useState(1);
  const [view, setView] = useState(savedView);
  const [version, setVersion] = useState(0);
  const query = useDebounced(filters.query);
  const creating = search.get('new') === '1';

  const params = new URLSearchParams({
    page: String(page),
    limit: '24',
    status: filters.status,
    archived: filters.archived,
    sort: filters.sort,
  });
  if (query.trim()) params.set('query', query.trim());
  // version меняет путь, чтобы список перечитался после действий.
  const list = useResource<{ items: ProjectListItem[]; pageInfo: PageInfo }>(
    `/projects?${params}&v=${version}`,
  );
  const actions = useProjectActions(() => setVersion((v) => v + 1));

  const filter = (patch: Partial<typeof filters>) => {
    setFilters({ ...filters, ...patch });
    setPage(1);
  };
  const choose = (next: 'grid' | 'table') => {
    localStorage.setItem(VIEW_KEY, next);
    setView(next);
  };
  const filtered = Boolean(query) || filters.status !== 'all' || filters.archived === 'true';

  return (
    <div className="page">
      <div className="heading">
        <h1>{t('Проекты')}</h1>
        <button type="button" className="action" onClick={() => setSearch({ new: '1' })}>
          <Plus size={18} aria-hidden="true" />
          {t('Новый проект')}
        </button>
      </div>
      <div className="filters">
        <input
          type="search"
          aria-label={t('Поиск проекта')}
          placeholder={t('Название проекта или клиент')}
          value={filters.query}
          onChange={(e) => filter({ query: e.target.value })}
        />
        <select
          aria-label={t('Статус')}
          value={filters.status}
          onChange={(e) => filter({ status: e.target.value })}
        >
          <option value="all">{t('Все статусы')}</option>
          <option value="open">{t('В работе')}</option>
          {Object.entries(STATUSES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label={t('Сортировка')}
          value={filters.sort}
          onChange={(e) => filter({ sort: e.target.value })}
        >
          <option value="updated">{t('Сначала изменённые')}</option>
          <option value="created">{t('Сначала новые')}</option>
          <option value="name">{t('По названию')}</option>
        </select>
        <select
          aria-label={t('Архив')}
          value={filters.archived}
          onChange={(e) => filter({ archived: e.target.value })}
        >
          <option value="false">{t('Не в архиве')}</option>
          <option value="true">{t('Архив')}</option>
        </select>
        <div className="segmented" role="group" aria-label={t('Вид списка')}>
          <button
            type="button"
            aria-label={t('Карточки')}
            aria-pressed={view === 'grid'}
            onClick={() => choose('grid')}
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            aria-label={t('Таблица')}
            aria-pressed={view === 'table'}
            onClick={() => choose('table')}
          >
            <Rows3 size={16} />
          </button>
        </div>
      </div>

      <LoadState {...list} />
      {list.data?.items.length === 0 && (
        <p className="empty">
          {filtered ? t('Ничего не найдено.') : t('Проектов пока нет. Создайте первый.')}
        </p>
      )}
      {list.data && list.data.items.length > 0 && view === 'grid' && (
        <ul className="project-grid">
          {list.data.items.map((project) => (
            <ProjectCard key={project.id} project={project} actions={actions} />
          ))}
        </ul>
      )}
      {list.data && list.data.items.length > 0 && view === 'table' && (
        <ProjectTable projects={list.data.items} actions={actions} />
      )}
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}

      {creating && (
        <Dialog label={t('Новый проект')} onClose={() => setSearch({})}>
          <NewProjectForm />
        </Dialog>
      )}
      {actions.dialogs}
    </div>
  );
};
