import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { LoadState } from '../../components/states';
import { Tip } from '../../components/Tip';
import { useResource } from '../../components/useResource';
import { locale, t } from '../../i18n';
import { useProfile } from '../auth/context';
import { StudioTotal } from '../estimates/StudioTotal';
import type { Project, ProjectDetails } from '../projects/model';
import { CoveringList } from './CoveringList';
import type { StudioRoom } from './design';
import { PropertiesPanel } from './PropertiesPanel';
import { StudioNotices } from './StudioNotices';
import { StudioToolbar } from './StudioToolbar';
import { useShortcuts } from './useShortcuts';
import { useStudio } from './useStudio';
import { VariantBar } from './VariantBar';
import { Viewport } from './Viewport';

/** На узком экране панели закрыты и выдвигаются поверх сцены по кнопке. */
const wideScreen = () => window.matchMedia('(min-width: 1100px)').matches;

const Studio = ({ project, room }: { project: Project; room: StudioRoom }) => {
  const { user } = useProfile();
  const studio = useStudio(user.id, room);
  const navigate = useNavigate();
  const [panels, setPanels] = useState(() => ({ left: wideScreen(), right: wideScreen() }));
  const [presenting, setPresenting] = useState(false);
  const readOnly = Boolean(project.archivedAt);
  const locked = readOnly || studio.draft !== null;
  const { design } = studio.valid;
  const { product, snapshot } = studio;
  const savedVersion = studio.state === 'saved' && !locked ? snapshot.version : null;

  useShortcuts({
    undo: locked ? undefined : studio.undo,
    redo: locked ? undefined : studio.redo,
    escape: presenting ? () => setPresenting(false) : undefined,
  });

  // Смета считается по серверной версии комнаты, поэтому сначала сохраняем.
  const leave = async (screen: 'estimate' | 'quote') => {
    if (readOnly || (await studio.saveNow())) await navigate(`/projects/${project.id}/${screen}`);
  };

  const variants = (
    <VariantBar
      room={{ projectId: project.id, roomId: room.id, version: savedVersion }}
      ids={design.variants}
      products={studio.products}
      selectedId={design.floor?.productId ?? null}
      disabled={locked}
      removable={!presenting}
      onSelect={studio.apply}
      onRemove={studio.dropVariant}
    />
  );

  return (
    <div className={presenting ? 'studio presenting' : 'studio'}>
      {presenting ? (
        <header className="toolbar">
          <strong className="back">{project.name}</strong>
          <span className="save-state" />
          <button type="button" onClick={() => setPresenting(false)}>
            <Pencil size={16} aria-hidden="true" />
            {t('Вернуться к редактированию')}
          </button>
        </header>
      ) : (
        <StudioToolbar
          project={project}
          studio={studio}
          readOnly={readOnly}
          locked={locked}
          panels={panels}
          onTogglePanel={(side) => setPanels((p) => ({ ...p, [side]: !p[side] }))}
          onPresent={() => setPresenting(true)}
          onLeave={(screen) => void leave(screen)}
        />
      )}

      {!readOnly && (
        <Tip id="studio">
          {t(
            'Выберите покрытие слева — оно ляжет на пол и появится в вариантах внизу. Вращайте комнату мышью или пальцем, «Показ клиенту» скрывает всё лишнее.',
          )}
        </Tip>
      )}
      <StudioNotices studio={studio} roomVersion={room.version} readOnly={readOnly} />

      <div className="workspace">
        {!presenting && panels.left && (
          <CoveringList
            selectedId={studio.form.floor?.productId ?? null}
            disabled={locked}
            onSelect={studio.apply}
          />
        )}
        <div className="stage">
          <Viewport design={design} product={product} invalid={studio.invalid} />
          {variants}
        </div>
        {!presenting && panels.right && (
          <PropertiesPanel
            form={studio.form}
            errors={studio.errors}
            product={product}
            disabled={locked}
            projectName={project.name}
            area={(design.room.length * design.room.width).toLocaleString(locale, {
              maximumFractionDigits: 2,
            })}
            onChange={studio.change}
            summary={
              <StudioTotal
                projectId={project.id}
                request={
                  savedVersion !== null && product?.active
                    ? { roomId: room.id, productId: product.id, roomVersion: savedVersion }
                    : null
                }
              />
            }
          />
        )}
      </div>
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
        <Link to="/projects">{t('← Проекты')}</Link>
      </div>
    );
  }
  const { project, rooms } = resource.data;
  const room = rooms[0] as StudioRoom | undefined;
  if (!room) return <Navigate to={`/projects/${project.id}`} replace />;
  return <Studio key={room.id} project={project} room={room} />;
};
