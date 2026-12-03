export type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';

export interface Snapshot {
  state: SaveState;
  /** Последняя версия, подтверждённая сервером. */
  version: number;
  error: string;
}

export interface AutosaveOptions<T> {
  initial: T;
  version: number;
  save: (value: T, version: number) => Promise<{ version: number }>;
  classify: (error: unknown) => { kind: 'conflict' | 'retry' | 'fatal'; message: string };
  isEqual: (a: T, b: T) => boolean;
  onChange: (snapshot: Snapshot) => void;
  /** Страховочная копия несохранённого; null — всё сохранено на сервере. */
  onDraft: (draft: { value: T; version: number } | null) => void;
  delayMs?: number;
  retryMs?: number;
}

/**
 * Автосохранение с debounce и optimistic locking. Одновременно выполняется не больше одного запроса;
 * изменения, сделанные во время запроса, уходят следующим — уже с новой версией.
 */
export const createAutosave = <T>(options: AutosaveOptions<T>) => {
  const { delayMs = 900, retryMs = 10_000 } = options;
  let value = options.initial;
  let saved = options.initial;
  let version = options.version;
  let state: SaveState = 'saved';
  let error = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;
  let flushRequested = false;
  // Пока редактор закрыт, новые таймеры не заводятся.
  let attached = true;

  const emit = (next: SaveState, message = '') => {
    state = next;
    error = message;
    options.onChange({ state, version, error });
  };

  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  const schedule = (ms: number) => {
    cancel();
    if (!attached) return;
    timer = setTimeout(() => void run(), ms);
  };

  const isDirty = () => !options.isEqual(value, saved);

  const run = (): Promise<void> => {
    cancel();
    if (running) return running;
    if (state === 'conflict' || !isDirty()) return Promise.resolve();
    const sent = value;
    emit('saving');
    running = options.save(sent, version).then(
      (result) => {
        running = null;
        saved = sent;
        version = result.version;
        if (!isDirty()) {
          flushRequested = false;
          options.onDraft(null);
          emit('saved');
          return;
        }
        options.onDraft({ value, version });
        emit('dirty');
        if (flushRequested) {
          flushRequested = false;
          return run();
        }
        schedule(delayMs);
      },
      (failure: unknown) => {
        running = null;
        flushRequested = false;
        const { kind, message } = options.classify(failure);
        if (kind === 'conflict') {
          emit('conflict', message);
          return;
        }
        emit('error', message);
        if (kind === 'retry') schedule(retryMs);
      },
    );
    return running;
  };

  return {
    change(next: T) {
      value = next;
      // Конфликт решает только пользователь: молча перезаписывать нельзя.
      if (state === 'conflict') {
        options.onDraft({ value, version });
        return;
      }
      if (!isDirty() && !running) {
        cancel();
        options.onDraft(null);
        emit('saved');
        return;
      }
      options.onDraft({ value, version });
      if (!running) {
        emit('dirty');
        schedule(delayMs);
      }
    },
    /** Сохранить немедленно (кнопка «Сохранить», уход со страницы). */
    flush(): Promise<void> {
      if (running) {
        flushRequested = true;
        return running;
      }
      return run();
    },
    /** Принять состояние сервера, отбросив локальные изменения. */
    reset(next: T, nextVersion: number) {
      cancel();
      value = next;
      saved = next;
      version = nextVersion;
      options.onDraft(null);
      emit('saved');
    },
    /** Явное решение пользователя после конфликта: записать своё поверх указанной версии. */
    overwrite(currentVersion: number) {
      version = currentVersion;
      emit('dirty');
      return run();
    },
    state: () => state,
    attach() {
      attached = true;
      if (!running && state === 'dirty') schedule(delayMs);
    },
    /** Уход со страницы: отправить несохранённое и больше не планировать повторы. */
    detach() {
      attached = false;
      cancel();
      if (running) flushRequested = true;
      else void run();
    },
  };
};
