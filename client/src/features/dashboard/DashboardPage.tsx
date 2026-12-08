import {
  Calculator,
  CircleCheck,
  FileText,
  FolderKanban,
  FolderPlus,
  Hammer,
  Layers,
  Plus,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { LoadState, type PageInfo } from '../../components/states';
import { useResource } from '../../components/useResource';
import { locale, t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import { Onboarding } from '../../pages/Onboarding';
import { useProfile } from '../auth/context';
import { priceLabel, type Product } from '../catalog/model';
import { STATUSES, type ProjectListItem, type ProjectStatus } from '../projects/model';
import { ProjectCard } from '../projects/ProjectCard';

interface Activity {
  type: 'project' | 'estimate' | 'quote';
  at: string;
  projectId: string;
  projectName: string;
  detail: string | null;
  by: string | null;
}

interface Summary {
  projects: {
    total: number;
    active: number;
    won: number;
    byStatus: Partial<Record<ProjectStatus, number>>;
  };
  offers: { count: number; totalMinor: number };
  activity: Activity[];
}

const Stat = (props: { icon: LucideIcon; label: string; value: string; note?: string }) => (
  <li className="stat">
    <props.icon size={20} aria-hidden="true" />
    <span>{props.label}</span>
    <strong>{props.value}</strong>
    {props.note && <small>{props.note}</small>}
  </li>
);

/** Одна полоса вместо диаграмм: где сейчас находятся проекты. */
const Pipeline = ({
  byStatus,
  total,
}: {
  byStatus: Summary['projects']['byStatus'];
  total: number;
}) => {
  const parts = (Object.keys(STATUSES) as ProjectStatus[]).filter((s) => byStatus[s]);
  if (total === 0) return null;
  return (
    <section className="panel">
      <h2>{t('Проекты по этапам')}</h2>
      <div className="pipeline" aria-hidden="true">
        {parts.map((status) => (
          <i key={status} className={`status-${status}`} style={{ flexGrow: byStatus[status] }} />
        ))}
      </div>
      <ul className="legend">
        {parts.map((status) => (
          <li key={status}>
            <i className={`status-${status}`} aria-hidden="true" />
            {STATUSES[status]}: <strong>{byStatus[status]}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
};

const ACTIVITY: Record<Activity['type'], [LucideIcon, (detail: string | null) => string]> = {
  project: [FolderPlus, () => t('Создан проект')],
  estimate: [Calculator, (n) => t('Сохранена смета № {0}', n)],
  quote: [FileText, (n) => t('Выпущено предложение {0}', n)],
};

const Feed = ({ items }: { items: Activity[] }) => (
  <section className="panel">
    <h2>{t('Последние действия')}</h2>
    {items.length === 0 && <p className="hint">{t('Пока ничего не происходило.')}</p>}
    <ul className="feed">
      {items.map((item) => {
        const [Icon, text] = ACTIVITY[item.type];
        return (
          <li key={`${item.type}-${item.at}-${item.projectId}`}>
            <Icon size={16} aria-hidden="true" />
            <span>
              {text(item.detail)} <Link to={`/projects/${item.projectId}`}>{item.projectName}</Link>
              <small>
                {[item.by, new Date(item.at).toLocaleString(locale)].filter(Boolean).join(' · ')}
              </small>
            </span>
          </li>
        );
      })}
    </ul>
  </section>
);

const CatalogShortcut = () => {
  const list = useResource<{ items: Product[]; pageInfo: PageInfo }>('/products?limit=4');
  return (
    <section className="panel">
      <h2>
        <Layers size={16} aria-hidden="true" /> {t('Каталог')}
      </h2>
      <LoadState {...list} />
      <ul className="mini-catalog">
        {list.data?.items.map((product) => {
          const picture = product.texture ?? product.image;
          return (
            <li key={product.id}>
              <Link to={`/catalog/${product.id}`}>
                {picture ? <img src={picture.thumbUrl} alt="" /> : <span className="swatch" />}
                <span>
                  {product.name}
                  <small>{priceLabel(product)}</small>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p>
        <Link to="/catalog">{t('Весь каталог')}</Link>
      </p>
    </section>
  );
};

export const DashboardPage = () => {
  const { user } = useProfile();
  const summary = useResource<Summary>('/dashboard');
  const recent = useResource<{ items: ProjectListItem[]; pageInfo: PageInfo }>('/projects?limit=3');
  const data = summary.data;

  return (
    <div className="page">
      <div className="hero">
        <div>
          <h1>
            {t('Здравствуйте,')} {user.fullName}
          </h1>
          <p>{t('Что сегодня считаем и показываем клиенту?')}</p>
        </div>
        <Link to="/projects?new=1" className="action">
          <Plus size={18} aria-hidden="true" />
          {t('Новый проект')}
        </Link>
      </div>

      <LoadState {...summary} />
      {data && (
        <ul className="stats">
          <Stat
            icon={FolderKanban}
            label={t('Всего проектов')}
            value={String(data.projects.total)}
          />
          <Stat icon={Hammer} label={t('В работе')} value={String(data.projects.active)} />
          <Stat
            icon={CircleCheck}
            label={t('Завершены успешно')}
            value={String(data.projects.won)}
          />
          <Stat
            icon={FileText}
            label={t('Сумма предложений')}
            value={formatMoney(data.offers.totalMinor)}
            note={t('по последнему в каждом проекте: {0}', data.offers.count)}
          />
        </ul>
      )}

      <Onboarding />

      <section>
        <div className="heading">
          <h2>{t('Недавно изменённые проекты')}</h2>
          <Link to="/projects">{t('Все проекты')}</Link>
        </div>
        <LoadState {...recent} />
        {recent.data?.items.length === 0 && <p className="empty">{t('Проектов пока нет.')}</p>}
        <ul className="project-grid">
          {recent.data?.items.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </ul>
      </section>

      <div className="columns">
        {data && <Feed items={data.activity} />}
        <div>
          {data && <Pipeline byStatus={data.projects.byStatus} total={data.projects.total} />}
          <CatalogShortcut />
        </div>
      </div>
    </div>
  );
};
