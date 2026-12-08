/** История для «Отменить / Повторить». Чистые функции без React. */
export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** Когда и в каком поле было последнее изменение — чтобы склеивать набор текста в один шаг. */
  stamp: { key: string; at: number };
}

const LIMIT = 50;
const MERGE_MS = 900;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export const createHistory = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
  stamp: { key: '', at: 0 },
});

export const record = <T>(history: History<T>, next: T, key: string, at: number): History<T> => {
  if (same(history.present, next)) return history;
  const merge = key !== '' && key === history.stamp.key && at - history.stamp.at < MERGE_MS;
  return {
    past: merge ? history.past : [...history.past, history.present].slice(-LIMIT),
    present: next,
    future: [],
    stamp: { key, at },
  };
};

export const undo = <T>(history: History<T>): History<T> => {
  const previous = history.past.at(-1);
  if (previous === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    stamp: { key: '', at: 0 },
  };
};

export const redo = <T>(history: History<T>): History<T> => {
  const [next, ...rest] = history.future;
  if (next === undefined) return history;
  return {
    past: [...history.past, history.present],
    present: next,
    future: rest,
    stamp: { key: '', at: 0 },
  };
};
