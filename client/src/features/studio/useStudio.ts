import { useEffect, useState } from 'react';
import { api, ApiError, errorMessage } from '../../services/api';
import type { Product } from '../catalog/model';
import type { ProjectDetails } from '../projects/model';
import { createAutosave, type Snapshot } from './autosave';
import { fromForm, sameValue, toForm, toValue, type StudioForm, type StudioRoom } from './design';
import { draftKey, readDraft, writeDraft, type Draft } from './localDraft';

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

/** Состояние редактора: форма, последнее корректное значение, автосохранение и черновик. */
export const useStudio = (userId: string, room: StudioRoom) => {
  const key = draftKey(userId, room.id);
  const [form, setForm] = useState(() => toForm(toValue(room)));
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
  const [product, setProduct] = useState<Product | null>(room.floorProduct);
  const [failure, setFailure] = useState('');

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

  // Товар на полу может смениться из черновика или после конфликта: догружаем его.
  const floorId = form.floor?.productId;
  const current = product && product.id === floorId ? product : null;
  useEffect(() => {
    if (!floorId || current) return;
    let cancelled = false;
    api<{ product: Product }>(`/products/${floorId}`)
      .then((r) => !cancelled && setProduct(r.product))
      .catch((e: unknown) => !cancelled && setFailure(errorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [floorId, current]);

  const checked = fromForm(form);
  const unsaved = snapshot.state !== 'saved' || !checked.ok;

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const update = (next: StudioForm) => {
    setForm(next);
    const result = fromForm(next);
    if (result.ok) {
      setValid(result.value);
      autosave.change(result.value);
    }
  };

  const latestRoom = async () => {
    const details = await api<ProjectDetails>(`/projects/${room.projectId}`);
    const latest = details.rooms.find((r) => r.id === room.id) as StudioRoom | undefined;
    if (!latest) throw new Error('Комната не найдена');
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
    product: current,
    snapshot,
    /** Неверный ввод ещё не отправлен, даже если прошлое значение сохранено. */
    state: !checked.ok && snapshot.state === 'saved' ? ('dirty' as const) : snapshot.state,
    invalid: !checked.ok,
    failure,
    draft,
    change: (patch: Partial<StudioForm>) => update({ ...form, ...patch }),
    selectProduct: (next: Product | null) => {
      setProduct(next);
      update({
        ...form,
        floor: next
          ? {
              productId: next.id,
              textureScale: form.floor?.textureScale ?? [1, 1],
              rotationDeg: form.floor?.rotationDeg ?? 0,
            }
          : null,
      });
    },
    save: () => void autosave.flush(),
    /** true — всё сохранено на сервере. */
    saveNow: async () => {
      await autosave.flush();
      return autosave.state() === 'saved';
    },
    restoreDraft: () => {
      if (!draft) return;
      update(toForm(draft.value));
      setDraft(null);
    },
    discardDraft: () => {
      writeDraft(key, null);
      setDraft(null);
    },
    loadLatest: () =>
      resolve((latest) => {
        autosave.reset(toValue(latest), latest.version);
        setForm(toForm(toValue(latest)));
        setValid(toValue(latest));
        setProduct(latest.floorProduct);
      }),
    overwrite: () => resolve((latest) => void autosave.overwrite(latest.version)),
  };
};
