import { lazy, Suspense, useState } from 'react';
import { t } from '../../i18n';
import type { Product } from '../catalog/model';
import { FloorPlan } from '../projects/FloorPlan';
import type { Design } from './design';
import { SceneBoundary } from './SceneBoundary';
import type { ViewId } from './views';

// Three.js загружается отдельным чанком, только когда нужна 3D-сцена.
const RoomScene = lazy(() => import('./RoomScene'));

const VIEWS: [ViewId | 'plan', string][] = [
  ['angle', t('Общий вид')],
  ['inside', t('От входа')],
  ['corner', t('Из угла')],
  ['top', t('Сверху')],
  ['plan', t('2D-план')],
];

export const Viewport = (props: { design: Design; product: Product | null; invalid: boolean }) => {
  const [view, setView] = useState<ViewId | 'plan'>('angle');
  const [reset, setReset] = useState(0);
  const { design, product } = props;

  return (
    <div className="scene">
      {view === 'plan' ? (
        <>
          <FloorPlan length={design.room.length} width={design.room.width} />
          <p className="plan-caption">
            {t('Покрытие:')} {design.floor ? (product?.name ?? '…') : t('не выбрано')}
          </p>
        </>
      ) : (
        <SceneBoundary>
          <Suspense fallback={<p role="status">{t('Загружаем 3D…')}</p>}>
            <RoomScene design={design} product={product} view={view} reset={reset} />
          </Suspense>
          <p className="controls">{t('ЛКМ — поворот · колесо — масштаб · ПКМ — перемещение')}</p>
        </SceneBoundary>
      )}
      <div className="views" role="group" aria-label={t('Ракурс')}>
        {VIEWS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => {
              setView(id);
              setReset((n) => n + 1);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {props.invalid && <p className="overlay">{t('Показаны последние корректные размеры')}</p>}
    </div>
  );
};
