import { lazy, Suspense, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { LoadState } from '../../components/states';
import { useResource } from '../../components/useResource';
import { useProfile } from '../auth/context';
import { StudioTotal } from '../estimates/StudioTotal';
import { FloorPlan } from '../projects/FloorPlan';
import type { Project, ProjectDetails } from '../projects/model';
import type { SaveState } from './autosave';
import { CoveringList } from './CoveringList';
import type { StudioRoom } from './design';
import { PropertiesPanel } from './PropertiesPanel';
import { SceneBoundary } from './SceneBoundary';
import { useStudio } from './useStudio';

// Three.js загружается отдельным чанком, только когда нужна 3D-сцена.
const RoomScene = lazy(() => import('./RoomScene'));

const STATE_LABELS: Record<SaveState, string> = {
  saved: 'Сохранено',
  dirty: 'Несохранённые изменения',
  saving: 'Сохраняется…',
  error: 'Ошибка сохранения',
  conflict: 'Конфликт версий',
};

const Studio = ({ project, room }: { project: Project; room: StudioRoom }) => {
  const { user } = useProfile();
  const studio = useStudio(user.id, room);
  const [view, setView] = useState<'3d' | '2d'>('3d');
  const readOnly = Boolean(project.archivedAt);
  const locked = readOnly || studio.draft !== null;
  const { design } = studio.valid;
  const navigate = useNavigate();

  // Смета считается по серверной версии комнаты, поэтому сначала сохраняем.
  const openAfterSave = async (screen: 'estimate' | 'quote') => {
    if (readOnly || (await studio.saveNow())) await navigate(`/projects/${project.id}/${screen}`);
  };
  const cannotLeave = studio.draft !== null || studio.invalid || studio.state === 'conflict';

  const { product, snapshot } = studio;
  const estimateRequest =
    studio.state === 'saved' && !locked && product?.active
      ? { roomId: room.id, productId: product.id, roomVersion: snapshot.version }
      : null;

  return (
    <div className="studio">
      <div className="toolbar">
        <Link to={`/projects/${project.id}`}>← {project.name}</Link>
        <span role="status" className={`save-state ${studio.state}`}>
          {readOnly ? 'Проект в архиве: только просмотр' : STATE_LABELS[studio.state]}
        </span>
        <button
          type="button"
          disabled={locked || studio.invalid || studio.state === 'saving'}
          onClick={studio.save}
        >
          Сохранить
        </button>
        <div className="toggle" role="group" aria-label="Вид">
          {(['2d', '3d'] as const).map((id) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
              {id.toUpperCase()}
            </button>
          ))}
        </div>
        <button type="button" disabled={cannotLeave} onClick={() => void openAfterSave('estimate')}>
          Смета
        </button>
        <button type="button" disabled={cannotLeave} onClick={() => void openAfterSave('quote')}>
          Создать PDF
        </button>
      </div>

      <div className="notices">
        {studio.draft && (
          <div className="alert" role="alert">
            В этом браузере остался несохранённый черновик.
            {studio.draft.version !== room.version &&
              ' После него комнату уже меняли: восстановление заменит эти изменения.'}{' '}
            <button type="button" disabled={readOnly} onClick={studio.restoreDraft}>
              Восстановить
            </button>{' '}
            <button type="button" onClick={studio.discardDraft}>
              Удалить черновик
            </button>
          </div>
        )}
        {studio.snapshot.state === 'conflict' && (
          <div className="alert" role="alert">
            Комнату изменил кто-то другой. Автосохранение остановлено, ваши изменения не отправлены.{' '}
            <button type="button" onClick={() => void studio.loadLatest()}>
              Загрузить актуальную версию
            </button>{' '}
            <button type="button" disabled={studio.invalid} onClick={() => void studio.overwrite()}>
              Сохранить мои изменения поверх
            </button>
          </div>
        )}
        {studio.snapshot.state === 'error' && (
          <p className="alert" role="alert">
            {studio.snapshot.error} Черновик сохранён в этом браузере.
          </p>
        )}
        {studio.failure && (
          <p className="alert" role="alert">
            {studio.failure}
          </p>
        )}
      </div>

      <CoveringList
        selectedId={studio.form.floor?.productId ?? null}
        disabled={locked}
        onSelect={studio.selectProduct}
      />
      <div className="scene">
        {view === '3d' ? (
          <SceneBoundary>
            <Suspense fallback={<p role="status">Загружаем 3D…</p>}>
              <RoomScene design={design} product={studio.product} />
            </Suspense>
            <p className="controls">ЛКМ — поворот · колесо — масштаб · ПКМ — перемещение</p>
          </SceneBoundary>
        ) : (
          <>
            <FloorPlan length={design.room.length} width={design.room.width} />
            <p className="plan-caption">
              Покрытие: {design.floor ? (studio.product?.name ?? '…') : 'не выбрано'}
            </p>
          </>
        )}
        {studio.invalid && <p className="overlay">Показаны последние корректные размеры</p>}
      </div>
      <PropertiesPanel
        form={studio.form}
        errors={studio.errors}
        product={studio.product}
        disabled={locked}
        onChange={studio.change}
        summary={<StudioTotal projectId={project.id} request={estimateRequest} />}
      />
    </div>
  );
};

export const StudioPage = () => {
  const { id = '' } = useParams();
  const resource = useResource<ProjectDetails>(`/projects/${encodeURIComponent(id)}`);
  if (!resource.data) {
    return (
      <div className="page">
        <LoadState {...resource} />
        <Link to="/projects">← Проекты</Link>
      </div>
    );
  }
  const { project, rooms } = resource.data;
  const room = rooms[0] as StudioRoom | undefined;
  if (!room) return <Navigate to={`/projects/${project.id}`} replace />;
  return <Studio key={room.id} project={project} room={room} />;
};
