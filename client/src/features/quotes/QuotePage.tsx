import { Link, useParams, useSearchParams } from 'react-router';
import { LoadState, type PageInfo } from '../../components/states';
import { useResource } from '../../components/useResource';
import { t } from '../../i18n';
import type { Estimate } from '../estimates/model';
import type { ProjectDetails } from '../projects/model';
import type { Company } from '../settings/model';
import type { Quote } from './model';
import { QuoteForm } from './QuoteForm';
import { QuoteList } from './QuoteList';

/** Выпуск предложения: настройки слева, документ таким, каким он выйдет, — справа. */
export const QuotePage = () => {
  const { id = '' } = useParams();
  const [search] = useSearchParams();
  const projectId = encodeURIComponent(id);
  const project = useResource<ProjectDetails>(`/projects/${projectId}`);
  const estimates = useResource<{ items: Estimate[]; pageInfo: PageInfo }>(
    `/projects/${projectId}/estimates?limit=100`,
  );
  const company = useResource<{ company: Company }>('/company');
  const reviseId = search.get('revise');
  const previous = useResource<{ quote: Quote }>(
    reviseId ? `/quotes/${encodeURIComponent(reviseId)}` : '/me',
  );
  const requested = search.get('estimate');
  // Без явного выбора берётся самая новая смета.
  const estimate = requested
    ? estimates.data?.items.find((e) => e.id === requested)
    : estimates.data?.items[0];
  const ready = project.data && estimate && company.data && (!reviseId || previous.data?.quote);

  return (
    <div className="page">
      <p>
        <Link to={`/projects/${id}`}>{t('← К проекту')}</Link>
      </p>
      <h1>{t('Коммерческое предложение')}</h1>
      <LoadState {...project} />
      <LoadState {...estimates} />
      {reviseId && <LoadState {...previous} />}
      {estimates.data && !estimate && (
        <p className="empty">
          {t('Сначала сохраните смету.')}{' '}
          <Link to={`/projects/${id}/estimate`}>{t('Перейти к смете')}</Link>
        </p>
      )}
      {ready && (
        <QuoteForm
          key={`${estimate.id}:${reviseId ?? ''}`}
          projectId={project.data!.project.id}
          estimate={estimate}
          roomVersion={project.data!.rooms[0]?.version}
          previous={reviseId ? previous.data?.quote : undefined}
          defaultTerms={company.data!.company.defaultTerms ?? ''}
        />
      )}
      {project.data && <QuoteList projectId={project.data.project.id} version={0} />}
    </div>
  );
};
