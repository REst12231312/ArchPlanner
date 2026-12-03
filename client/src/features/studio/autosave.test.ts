import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAutosave, type Snapshot } from './autosave';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const setup = () => {
  const calls: [string, number][] = [];
  const pending: { resolve: () => void; reject: (kind: string) => void }[] = [];
  const log: { snapshot?: Snapshot; draft: string | null } = { draft: null };

  const autosave = createAutosave<string>({
    initial: 'a',
    version: 1,
    save: (value, version) => {
      calls.push([value, version]);
      return new Promise((resolve, reject) => {
        pending.push({ resolve: () => resolve({ version: version + 1 }), reject });
      });
    },
    classify: (e) => ({ kind: e as 'conflict' | 'retry' | 'fatal', message: String(e) }),
    isEqual: (x, y) => x === y,
    onChange: (snapshot) => (log.snapshot = snapshot),
    onDraft: (draft) => (log.draft = draft?.value ?? null),
    delayMs: 900,
    retryMs: 10_000,
  });

  const settle = async (outcome: 'ok' | 'conflict' | 'retry' | 'fatal') => {
    const request = pending.shift();
    if (!request) throw new Error('нет запроса');
    if (outcome === 'ok') request.resolve();
    else request.reject(outcome);
    await vi.advanceTimersByTimeAsync(0);
  };

  return { autosave, calls, log, settle, tick: (ms: number) => vi.advanceTimersByTimeAsync(ms) };
};

describe('автосохранение', () => {
  it('серия изменений даёт один запрос после паузы', async () => {
    const t = setup();
    t.autosave.change('b');
    await t.tick(500);
    t.autosave.change('c');
    await t.tick(899);
    expect(t.calls).toEqual([]);
    expect(t.log.snapshot?.state).toBe('dirty');

    await t.tick(1);
    expect(t.calls).toEqual([['c', 1]]);
    await t.settle('ok');
    expect(t.log.snapshot).toMatchObject({ state: 'saved', version: 2 });
    expect(t.log.draft).toBeNull();
  });

  it('ручное сохранение уходит сразу, повторное нажатие не создаёт дубликат', async () => {
    const t = setup();
    t.autosave.change('b');
    void t.autosave.flush();
    void t.autosave.flush();
    expect(t.calls).toEqual([['b', 1]]);
    await t.settle('ok');
    await t.autosave.flush();
    await t.tick(20_000);
    expect(t.calls).toHaveLength(1);
  });

  it('изменение во время запроса сохраняется следующим с новой версией', async () => {
    const t = setup();
    t.autosave.change('b');
    await t.tick(900);
    t.autosave.change('c');
    await t.tick(5000);
    expect(t.calls).toHaveLength(1);

    await t.settle('ok');
    expect(t.log.snapshot?.state).toBe('dirty');
    await t.tick(900);
    expect(t.calls[1]).toEqual(['c', 2]);
  });

  it('возврат к сохранённому значению отменяет запрос', async () => {
    const t = setup();
    t.autosave.change('b');
    t.autosave.change('a');
    await t.tick(5000);
    expect(t.calls).toEqual([]);
    expect(t.log.snapshot?.state).toBe('saved');
  });

  it('сетевая ошибка: черновик остаётся, затем повтор', async () => {
    const t = setup();
    t.autosave.change('b');
    await t.tick(900);
    await t.settle('retry');
    expect(t.log.snapshot?.state).toBe('error');
    expect(t.log.draft).toBe('b');

    await t.tick(10_000);
    await t.settle('ok');
    expect(t.log.snapshot?.state).toBe('saved');
  });

  it('постоянная ошибка не повторяется сама', async () => {
    const t = setup();
    t.autosave.change('b');
    await t.tick(900);
    await t.settle('fatal');
    await t.tick(60_000);
    expect(t.calls).toHaveLength(1);
  });

  it('конфликт останавливает сохранение, пока пользователь не решит', async () => {
    const t = setup();
    t.autosave.change('b');
    await t.tick(900);
    await t.settle('conflict');
    t.autosave.change('c');
    void t.autosave.flush();
    await t.tick(60_000);
    expect(t.calls).toHaveLength(1);
    expect(t.log.snapshot?.state).toBe('conflict');
    expect(t.log.draft).toBe('c');

    void t.autosave.overwrite(7);
    expect(t.calls[1]).toEqual(['c', 7]);
  });

  it('загрузка версии сервера отбрасывает локальные изменения', async () => {
    const t = setup();
    t.autosave.change('b');
    t.autosave.reset('server', 5);
    await t.tick(5000);
    expect(t.calls).toEqual([]);
    expect(t.log.snapshot).toMatchObject({ state: 'saved', version: 5 });
  });
});

describe('уход из редактора', () => {
  it('отправляет несохранённое и не оставляет таймеров повтора', async () => {
    const t = setup();
    t.autosave.change('b');
    t.autosave.detach();
    expect(t.calls).toEqual([['b', 1]]);
    await t.settle('retry');
    await t.tick(60_000);
    expect(t.calls).toHaveLength(1);
    expect(t.log.draft).toBe('b');
  });
});

describe('сохранение перед переходом к смете', () => {
  it('flush дожидается и изменения, сделанного во время запроса', async () => {
    const t = setup();
    t.autosave.change('b');
    void t.autosave.flush();
    t.autosave.change('c');
    let done = false;
    void t.autosave.flush().then(() => (done = true));

    await t.settle('ok');
    expect(done).toBe(false);
    await t.settle('ok');
    expect(done).toBe(true);
    expect(t.autosave.state()).toBe('saved');
  });
});
