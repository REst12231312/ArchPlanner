import { t } from '../../i18n';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Field } from '../../components/Field';
import { LoadState } from '../../components/states';
import { useResource } from '../../components/useResource';
import { api, ApiError, errorMessage } from '../../services/api';
import type { Project, ProjectDetails } from '../projects/model';
import type { StudioRoom } from '../studio/design';
import { Breakdown } from './Breakdown';
import { EstimateHistory } from './History';
import { decimal, parseWaste, WASTE_MAX, type Estimate } from './model';
import { usePreview } from './usePreview';

const Calculator = (props: {
  project: Project;
  room: StudioRoom;
  onSaved: () => void;
  onOutdated: () => void;
}) => {
  const { project, room } = props;
  const product = room.floorProduct;
  const [waste, setWaste] = useState(() =>
    product ? decimal(String(product.defaultWastePercent)) : '',
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [savedId, setSavedId] = useState('');
  const [failure, setFailure] = useState('');
  const wastePercent = parseWaste(waste);

  const request =
    product && wastePercent !== null
      ? { roomId: room.id, productId: product.id, roomVersion: room.version, wastePercent }
      : null;
  const preview = usePreview(project.id, request);

  if (!product) {
    return (
      <p className="empty">
        {t('На полу не выбрано покрытие.')}{' '}
        <Link to={`/projects/${project.id}/studio`}>{t('Выбрать')}</Link>
      </p>
    );
  }

  const save = async () => {
    if (!request) return;
    setBusy(true);
    setNotice('');
    setFailure('');
    try {
      const { estimate } = await api<{ estimate: Estimate }>(`/projects/${project.id}/estimates`, {
        method: 'POST',
        body: request,
      });
      setNotice(t('Смета № {0} сохранена', estimate.version));
      setSavedId(estimate.id);
      props.onSaved();
    } catch (error) {
      setFailure(errorMessage(error));
      if (error instanceof ApiError && error.code === 'VERSION_CONFLICT') props.onOutdated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card wide">
      <Field
        label={t('Запас, %')}
        inputMode="decimal"
        value={waste}
        disabled={busy}
        error={wastePercent === null ? t('Число от 0 до {0}', WASTE_MAX) : undefined}
        onChange={(e) => {
          setWaste(e.target.value);
          setNotice('');
        }}
      />
      <p className="hint">
        {t('По умолчанию у товара:')} {decimal(String(product.defaultWastePercent))}{' '}
        {t('%. Покрытие и размеры меняются в')}{' '}
        <Link to={`/projects/${project.id}/studio`}>Room Studio</Link>.
      </p>
      <LoadState {...preview} />
      {preview.data && <Breakdown calculation={preview.data} />}
      <p className="success" role="status">
        {notice}{' '}
        {notice && (
          <Link to={`/projects/${project.id}/quote?estimate=${savedId}`}>
            {t('Создать предложение')}
          </Link>
        )}
      </p>
      {failure && (
        <p className="alert" role="alert">
          {failure}
        </p>
      )}
      {project.archivedAt ? (
        <p>{t('Проект в архиве: новые сметы не сохраняются.')}</p>
      ) : (
        <button
          className="primary"
          type="button"
          disabled={busy || !preview.data}
          onClick={() => void save()}
        >
          {busy ? t('Сохраняем…') : t('Сохранить смету')}
        </button>
      )}
    </section>
  );
};

export const EstimatePage = () => {
  const { id = '' } = useParams();
  const resource = useResource<ProjectDetails>(`/projects/${encodeURIComponent(id)}`);
  const [saved, setSaved] = useState(0);
  const project = resource.data?.project;
  const room = resource.data?.rooms[0] as StudioRoom | undefined;

  return (
    <div className="page">
      <p>
        <Link to={`/projects/${id}`}>{t('← К проекту')}</Link>
      </p>
      <h1>
        {t('Смета')}
        {project && `: ${project.name}`}
      </h1>
      <LoadState {...resource} />
      {project && !room && <p className="empty">{t('Сначала создайте комнату в проекте.')}</p>}
      {project && room && (
        <>
          <Calculator
            key={`${room.id}:${room.version}`}
            project={project}
            room={room}
            onSaved={() => setSaved((n) => n + 1)}
            onOutdated={resource.reload}
          />
          <EstimateHistory projectId={project.id} version={saved} />
        </>
      )}
    </div>
  );
};
