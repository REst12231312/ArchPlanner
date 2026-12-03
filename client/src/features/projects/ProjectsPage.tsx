import { useState } from 'react';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useDebounced } from '../../components/useDebounced';
import { useResource } from '../../components/useResource';
import { STATUSES, type Project } from './model';
import { NewProjectForm } from './NewProjectForm';
import { ProjectTable } from './ProjectTable';

export const ProjectsPage = () => {
  const [filters, setFilters] = useState({ query: '', status: 'all', archived: 'false' });
  const [page, setPage] = useState(1);
  const query = useDebounced(filters.query);

  const params = new URLSearchParams({
    page: String(page),
    limit: '20',
    status: filters.status,
    archived: filters.archived,
  });
  if (query.trim()) params.set('query', query.trim());
  const list = useResource<{ items: Project[]; pageInfo: PageInfo }>(`/projects?${params}`);

  const filter = (patch: Partial<typeof filters>) => {
    setFilters({ ...filters, ...patch });
    setPage(1);
  };

  return (
    <div className="page">
      <h1>Проекты</h1>
      <div className="filters">
        <input
          type="search"
          aria-label="Поиск проекта"
          placeholder="Название проекта или клиент"
          value={filters.query}
          onChange={(e) => filter({ query: e.target.value })}
        />
        <select
          aria-label="Статус"
          value={filters.status}
          onChange={(e) => filter({ status: e.target.value })}
        >
          <option value="all">Все статусы</option>
          <option value="open">В работе</option>
          {Object.entries(STATUSES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Архив"
          value={filters.archived}
          onChange={(e) => filter({ archived: e.target.value })}
        >
          <option value="false">Не в архиве</option>
          <option value="true">Архив</option>
        </select>
      </div>

      <LoadState {...list} />
      {list.data?.items.length === 0 && (
        <p className="empty">
          {query || filters.status !== 'all' || filters.archived === 'true'
            ? 'Ничего не найдено.'
            : 'Проектов пока нет. Создайте первый ниже.'}
        </p>
      )}
      {list.data && list.data.items.length > 0 && <ProjectTable projects={list.data.items} />}
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}

      <NewProjectForm />
    </div>
  );
};
