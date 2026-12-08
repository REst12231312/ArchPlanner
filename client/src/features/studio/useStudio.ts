import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { api, ApiError, errorMessage } from '../../services/api';
import type { ProjectDetails } from '../projects/model';
import { createAutosave, type Snapshot } from './autosave';
import { fromForm, sameValue, toForm, toValue, type StudioForm, type StudioRoom } from './design';
import { createHistory, record, redo, undo, type History } from './history';
import { draftKey, readDraft, writeDraft, type Draft } from './localDraft';
import { useProducts } from './useProducts';
import { applyCovering, removeVariant } from './variants';

const classify = (error: unknown) => {
  if (error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
    return { kind: 'conflict' as const, message: error.message };
  }
  const temporary =
    error instanceof ApiError &&
    (error.status === 0 || error.status >= 500 || error.status === 429);
  return {
    kind: temporary ? ('retry' as const) : ('fatal' as const),
    message: errorMessage(error),
  };
};

/** Состояние редактора: форма с историей, автосохранение, черновик и товары. */
export const useStudio = (userId: string, room: StudioRoom) => {
  const key = draftKey(userId, room.id);
  const [history, setHistory] = useState<History<StudioForm>>(() =>
    createHistory(toForm(toValue(room))),
  );
  const form = history.present;
  const [valid, setValid] = useState(() => toValue(room));
  const [snapshot, setSnapshot] = useState<Snapshot>({
    state: 'saved',
    version: room.version,
    error: '',
  });
  const [draft, setDraft] = useState<Draft | null>(() => {
    const stored = readDraft(key);
    return stored && !sameValue(stored.value, toValue(room)) ? stored : null;
  });
  const [failure, setFailure] = useState('');

  const floorId = form.floor?.productId;
  const products = useProducts(
    [...form.variants, ...(floorId ? [floorId] : [])],
    room.floorProduct,
    setFailure,
  );

  const [autosave] = useState(() =>
    createAutosave({
      initial: toValue(room),
      version: room.version,
      isEqual: sameValue,
      classify,
      onChange: setSnapshot,
      onDraft: (next) => writeDraft(key, next),
      save: async ({ name, design }, version) => {
        const result = await api<{ room: StudioRoom }>(`/rooms/${room.id}/design`, {
          method: 'PUT',
          body: { version, name, designJson: design },
        });
        return { version: result.room.version };
      },
    }),
  );

  useEffect(() => {
    autosave.attach();
    return () => autosave.detach();
  }, [autosave]);

  const checked = fromForm(form);
  const unsaved = snapshot.state !== 'saved' || !checked.ok;

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  /** Всё корректное уходит в автосохранение — и новые изменения, и отмена. */
  const show = (next: History<StudioForm>) => {
    setHistory(next);
    const result = fromForm(next.present);
    if (result.ok) {
      setValid(result.value);
      autosave.change(result.value);
    }
  };

  const edit = (next: StudioForm, field = '') => show(record(history, next, field, Date.now()));

  const latestRoom = async () => {
    const details = await api<ProjectDetails>(`/projects/${room.projectId}`);
    const latest = details.rooms.find((r) => r.id === room.id) as StudioRoom | undefined;
    if (!latest) throw new Error(t('Комната не найдена'));
    return latest;
  };

  const resolve = async (action: (latest: StudioRoom) => void) => {
    setFailure('');
    try {
      action(await latestRoom());
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  return {
    form,
    errors: checked.ok ? {} : checked.errors,
    valid,
    products,
    product: floorId ? (products[floorId] ?? null) : null,
    snapshot,
    /** Неверный ввод ещё не отправлен, даже если прошлое значение сохранено. */
    state: !checked.ok && snapshot.state === 'saved' ? ('dirty' as const) : snapshot.state,
    invalid: !checked.ok,
    failure,
    draft,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => show(undo(history)),
    redo: () => show(redo(history)),
    change: (patch: Partial<StudioForm>) => edit({ ...form, ...patch }, Object.keys(patch).join()),
    apply: (productId: string | null) => edit(applyCovering(form, productId)),
    dropVariant: (productId: string) => edit(removeVariant(form, productId)),
    save: () => void autosave.flush(),
    /** true — всё сохранено на сервере. */
    saveNow: async () => {
      await autosave.flush();
      return autosave.state() === 'saved';
    },
    restoreDraft: () => {
      if (!draft) return;
      edit(toForm(draft.value));
      setDraft(null);
    },
    discardDraft: () => {
      writeDraft(key, null);
      setDraft(null);
    },
    loadLatest: () =>
      resolve((latest) => {
        autosave.reset(toValue(latest), latest.version);
        // Чужую версию «отменить» нельзя: история начинается заново.
        setHistory(createHistory(toForm(toValue(latest))));
        setValid(toValue(latest));
      }),
    overwrite: () => resolve((latest) => void autosave.overwrite(latest.version)),
  };
};

export type Studio = ReturnType<typeof useStudio>;
