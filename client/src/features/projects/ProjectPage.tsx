import { locale, t } from '../../i18n';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { LoadState, type PageInfo } from '../../components/states';
import { useResource } from '../../components/useResource';
import { api, errorMessage } from '../../services/api';
import { manageableRoles } from '../../shared/roles';
import { useProfile } from '../auth/context';
import { EstimateHistory } from '../estimates/History';
import { QuoteList } from '../quotes/QuoteList';
import { STATUSES, type Project, type ProjectDetails, type Room } from './model';
import { FloorPlan } from './FloorPlan';
import { NewRoomForm } from './NewRoomForm';

interface Assignee {
  id: string;
  userId: string;
  fullName: string;
  status: 'active' | 'disabled';
}

type Change = (patch: { status?: string; ownerUserId?: string; archived?: boolean }) => void;

/** Список сотрудников доступен только owner и admin — они и назначают ответственного. */
const OwnerSelect = (props: { project: Project; disabled: boolean; onChange: Change }) => {
  const list = useResource<{ items: Assignee[]; pageInfo: PageInfo }>('/members?limit=100');
  if (!list.data) return <LoadState {...list} />;
  const options = list.data.items.filter(
    (m) => m.status === 'active' || m.userId === props.project.owner.userId,
  );
  return (
    <select
      aria-label={t('Ответственный')}
      value={props.project.owner.userId}
      disabled={props.disabled}
      onChange={(e) => props.onChange({ ownerUserId: e.target.value })}
    >
      {options.map((m) => (
        <option key={m.id} value={m.userId}>
          {m.fullName}
        </option>
      ))}
    </select>
  );
};

const roomSize = (room: Room) =>
  t(
    '{0} м',
    [room.lengthM, room.widthM, room.heightM].map((v) => v.toLocaleString(locale)).join(' × '),
  );

export const ProjectPage = () => {
  const { id = '' } = useParams();
  const { role } = useProfile();
  const resource = useResource<ProjectDetails>(`/projects/${encodeURIComponent(id)}`);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const project = resource.data?.project;
  const archived = Boolean(project?.archivedAt);

  const change: Change = async (patch) => {
    if (!project) return;
    setBusy(true);
    setNotice('');
    setFailure('');
    try {
      await api(`/projects/${project.id}`, {
        method: 'PATCH',
        body: { ...patch, version: project.version },
      });
      setNotice(t('Изменения сохранены'));
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      // И после конфликта показываем актуальное состояние с сервера.
      resource.reload();
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <p>
        <Link to="/projects">{t('← Проекты')}</Link>
      </p>
      <LoadState {...resource} />
      {resource.data && project && (
        <>
          <h1>
            {project.name} {archived && <span className="badge">{t('В архиве')}</span>}
          </h1>
          <p className="success" role="status">
            {notice}
          </p>
          {failure && (
            <p className="alert" role="alert">
              {failure}
            </p>
          )}
          <dl>
            <div>
              <dt>{t('Клиент')}</dt>
              <dd>
                <Link to={`/customers/${project.customer.id}`}>{project.customer.name}</Link>
              </dd>
            </div>
            <div>
              <dt>{t('Ответственный')}</dt>
              <dd>
                {manageableRoles(role).length > 0 ? (
                  <OwnerSelect project={project} disabled={busy || archived} onChange={change} />
                ) : (
                  project.owner.fullName
                )}
              </dd>
            </div>
            <div>
              <dt>{t('Статус')}</dt>
              <dd>
                <select
                  aria-label={t('Статус')}
                  value={project.status}
                  disabled={busy || archived}
                  onChange={(e) => change({ status: e.target.value })}
                >
                  {Object.entries(STATUSES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
          </dl>
          <p>
            <button type="button" disabled={busy} onClick={() => change({ archived: !archived })}>
              {archived ? t('Восстановить') : t('В архив')}
            </button>
          </p>

          {resource.data.rooms[0] ? (
            <section className="planbox">
              <h2>
                {resource.data.rooms[0].name}: {roomSize(resource.data.rooms[0])}
              </h2>
              <p>
                <Link className="action" to={`/projects/${project.id}/studio`}>
                  {t('Открыть Room Studio')}
                </Link>
              </p>
              <FloorPlan
                length={resource.data.rooms[0].lengthM}
                width={resource.data.rooms[0].widthM}
              />
            </section>
          ) : archived ? (
            <p className="empty">{t('В этом проекте нет комнаты.')}</p>
          ) : (
            // MVP: одна комната в интерфейсе, хотя модель данных допускает несколько.
            <NewRoomForm projectId={project.id} />
          )}
          {resource.data.rooms[0] && (
            <p>
              <Link className="action" to={`/projects/${project.id}/estimate`}>
                {t('Рассчитать смету')}
              </Link>
            </p>
          )}
          <EstimateHistory projectId={project.id} version={0} />
          <QuoteList projectId={project.id} version={0} />
        </>
      )}
    </div>
  );
};
