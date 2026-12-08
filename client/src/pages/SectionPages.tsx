import { Link } from 'react-router';
import { LoadState, type PageInfo } from '../components/states';
import { useResource } from '../components/useResource';
import { useProfile } from '../features/auth/context';
import type { Project } from '../features/projects/model';
import { ProjectTable } from '../features/projects/ProjectTable';
import { Onboarding } from './Onboarding';

const Projects = ({ title, query, empty }: { title: string; query: string; empty: string }) => {
  const list = useResource<{ items: Project[]; pageInfo: PageInfo }>(`/projects?${query}`);
  return (
    <section>
      <h2>
        {title}
        {list.data && ` · ${list.data.pageInfo.total}`}
      </h2>
      <LoadState {...list} />
      {list.data?.items.length === 0 && <p className="empty">{empty}</p>}
      {list.data && list.data.items.length > 0 && <ProjectTable projects={list.data.items} />}
    </section>
  );
};

export const DashboardPage = () => {
  const { user } = useProfile();
  return (
    <div className="page">
      <h1>Здравствуйте, {user.fullName}</h1>
      <p className="filters">
        <Link to="/projects">Все проекты и новый проект</Link>
        <Link to="/customers">Клиенты</Link>
        <Link to="/catalog">Каталог</Link>
      </p>
      <Onboarding />
      <Projects title="Последние проекты" query="limit=5" empty="Проектов пока нет." />
      <Projects
        title="Активные проекты"
        query="status=open&limit=10"
        empty="Нет проектов в работе."
      />
    </div>
  );
};

export const NotFoundPage = () => (
  <div className="page">
    <h1>Страница не найдена</h1>
    <Link to="/">На главную</Link>
  </div>
);
