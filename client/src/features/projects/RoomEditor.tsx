import { useEffect, useState, type FormEvent } from 'react';
import { Field } from '../../components/Field';
import { api, ApiError, errorMessage } from '../../services/api';
import { FloorPlan } from './FloorPlan';
import type { ProjectDetails, Room } from './model';
import { checkDraft, isDirty, toDraft, type RoomDraft } from './roomDraft';

type Status = { kind: 'idle' | 'saving' | 'saved' | 'conflict' } | { kind: 'error'; text: string };

const FIELDS: { key: keyof RoomDraft; label: string; decimal: boolean }[] = [
  { key: 'name', label: 'Название комнаты', decimal: false },
  { key: 'length', label: 'Длина, м', decimal: true },
  { key: 'width', label: 'Ширина, м', decimal: true },
  { key: 'height', label: 'Высота, м', decimal: true },
];

/**
 * Редактор хранит свою базовую версию: фоновое обновление проекта не стирает ввод и не подменяет
 * версию, с которой сравнивает сервер.
 */
export const RoomEditor = (props: {
  projectId: string;
  initial: Room | null;
  readOnly: boolean;
}) => {
  const [saved, setSaved] = useState(props.initial);
  const [draft, setDraft] = useState(() => toDraft(props.initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [plan, setPlan] = useState(
    props.initial ? { length: props.initial.lengthM, width: props.initial.widthM } : null,
  );
  const dirty = isDirty(draft, saved);
  const busy = status.kind === 'saving';

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const apply = (next: RoomDraft) => {
    setDraft(next);
    const result = checkDraft(next);
    if (result.ok) setPlan({ length: result.body.lengthM, width: result.body.widthM });
    return result;
  };

  const change = (key: keyof RoomDraft, value: string) => {
    const result = apply({ ...draft, [key]: value });
    // Ошибку у поля показываем после попытки сохранить, а исправленную убираем сразу.
    if (errors[key] && (result.ok || !result.errors[key])) {
      setErrors(Object.fromEntries(Object.entries(errors).filter(([field]) => field !== key)));
    }
    if (status.kind !== 'conflict') setStatus({ kind: 'idle' });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const result = checkDraft(draft);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setStatus({ kind: 'saving' });
    try {
      const response = await api<{ room: Room }>(
        saved ? `/rooms/${saved.id}` : `/projects/${props.projectId}/rooms`,
        saved
          ? { method: 'PATCH', body: { ...result.body, version: saved.version } }
          : { method: 'POST', body: result.body },
      );
      setSaved(response.room);
      apply(toDraft(response.room));
      setStatus({ kind: 'saved' });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
        setStatus({ kind: 'conflict' });
      } else {
        setStatus({ kind: 'error', text: errorMessage(error) });
      }
    }
  };

  const loadLatest = async () => {
    setStatus({ kind: 'saving' });
    try {
      const details = await api<ProjectDetails>(`/projects/${props.projectId}`);
      const latest = details.rooms.find((room) => room.id === saved?.id) ?? null;
      setSaved(latest);
      apply(toDraft(latest));
      setErrors({});
      setStatus({ kind: 'idle' });
    } catch (error) {
      setStatus({ kind: 'error', text: errorMessage(error) });
    }
  };

  const indicator = busy
    ? 'Сохраняется…'
    : dirty
      ? 'Есть несохранённые изменения'
      : saved
        ? 'Сохранено'
        : 'Комната ещё не создана';

  return (
    <div className="room">
      <form className="card" onSubmit={save} noValidate>
        <h2>{saved ? 'Комната' : 'Новая комната'}</h2>
        <p role="status" className={dirty ? 'unsaved' : 'hint'}>
          {indicator}
        </p>
        {status.kind === 'conflict' && (
          <div className="alert" role="alert">
            <p>
              Комнату уже изменил кто-то другой. Ваши значения не сохранены и остаются в полях:
              запишите их, затем загрузите актуальную версию.
            </p>
            <button type="button" onClick={() => void loadLatest()}>
              Загрузить актуальную версию
            </button>
          </div>
        )}
        {status.kind === 'error' && (
          <p className="alert" role="alert">
            Ошибка сохранения: {status.text}
          </p>
        )}
        {FIELDS.map(({ key, label, decimal }) => (
          <Field
            key={key}
            label={label}
            inputMode={decimal ? 'decimal' : 'text'}
            value={draft[key]}
            disabled={props.readOnly || busy}
            error={errors[key]}
            onChange={(event) => change(key, event.target.value)}
          />
        ))}
        {!props.readOnly && (
          <button
            className="primary"
            type="submit"
            disabled={busy || status.kind === 'conflict' || (!dirty && saved !== null)}
          >
            {saved ? 'Сохранить' : 'Создать комнату'}
          </button>
        )}
      </form>
      <section className="planbox" aria-label="2D-план">
        {plan ? (
          <FloorPlan length={plan.length} width={plan.width} />
        ) : (
          <p className="empty">Введите размеры, чтобы увидеть план.</p>
        )}
      </section>
    </div>
  );
};
