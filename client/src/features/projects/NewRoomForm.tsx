import { t } from '../../i18n';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Field } from '../../components/Field';
import { api, errorMessage } from '../../services/api';
import { parseDimension } from '../../shared/room';
import { FloorPlan } from './FloorPlan';
import { checkDraft, type RoomDraft } from './roomDraft';

const FIELDS: { key: keyof RoomDraft; label: string }[] = [
  { key: 'name', label: t('Название комнаты') },
  { key: 'length', label: t('Длина, м') },
  { key: 'width', label: t('Ширина, м') },
  { key: 'height', label: t('Высота, м') },
];

export const NewRoomForm = ({ projectId }: { projectId: string }) => {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<RoomDraft>({
    name: t('Комната'),
    length: '',
    width: '',
    height: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);

  const length = parseDimension(draft.length);
  const width = parseDimension(draft.width);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const result = checkDraft(draft);
    setErrors(result.ok ? {} : result.errors);
    if (!result.ok) return;
    setPending(true);
    setFailure('');
    try {
      await api(`/projects/${projectId}/rooms`, { method: 'POST', body: result.body });
      await navigate(`/projects/${projectId}/studio`);
    } catch (error) {
      setFailure(errorMessage(error));
      setPending(false);
    }
  };

  return (
    <div className="room">
      <form className="card" onSubmit={submit} noValidate>
        <h2>{t('Новая комната')}</h2>
        {failure && (
          <p className="alert" role="alert">
            {failure}
          </p>
        )}
        {FIELDS.map(({ key, label }) => (
          <Field
            key={key}
            label={label}
            inputMode={key === 'name' ? 'text' : 'decimal'}
            value={draft[key]}
            error={errors[key]}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
          />
        ))}
        <button className="primary" type="submit" disabled={pending}>
          {pending ? t('Создаём…') : t('Создать комнату')}
        </button>
      </form>
      <section className="planbox" aria-label={t('2D-план')}>
        {length > 0 && width > 0 && length <= 50 && width <= 50 ? (
          <FloorPlan length={length} width={width} />
        ) : (
          <p className="empty">{t('Введите размеры, чтобы увидеть план.')}</p>
        )}
      </section>
    </div>
  );
};
