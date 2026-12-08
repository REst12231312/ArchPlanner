import { describe, expect, it } from 'vitest';
import type { StudioForm } from './design';
import { createHistory, record, redo, undo } from './history';
import { applyCovering, MAX_VARIANTS, removeVariant } from './variants';
import { cameraFor } from './views';

const form: StudioForm = {
  name: 'Зал',
  length: '5',
  width: '4',
  height: '2,7',
  floor: null,
  wallColor: '#f2f0ea',
  variants: [],
};

describe('отмена и повтор', () => {
  it('отменяет и повторяет по шагам; новое изменение стирает «повтор»', () => {
    let h = createHistory('a');
    h = record(h, 'b', '', 0);
    h = record(h, 'c', '', 1);
    h = undo(h);
    expect(h.present).toBe('b');
    expect(redo(h).present).toBe('c');
    h = record(h, 'd', '', 2);
    expect(h.future).toEqual([]);
    expect(undo(undo(h)).present).toBe('a');
  });

  it('набор в одном поле — один шаг, пауза или другое поле — новый', () => {
    let h = createHistory('');
    h = record(h, '1', 'length', 1000);
    h = record(h, '12', 'length', 1200);
    expect(h.past).toEqual(['']);
    h = record(h, '123', 'length', 5000);
    h = record(h, '1234', 'width', 5100);
    expect(h.past).toEqual(['', '12', '123']);
  });

  it('на краях и без изменений ничего не происходит', () => {
    const h = createHistory({ a: 1 });
    expect(undo(h)).toBe(h);
    expect(redo(h)).toBe(h);
    expect(record(h, { a: 1 }, '', 0)).toBe(h);
  });

  it('история не растёт бесконечно', () => {
    let h = createHistory(0);
    for (let i = 1; i <= 80; i++) h = record(h, i, '', i);
    expect(h.past).toHaveLength(50);
  });
});

describe('варианты покрытий', () => {
  const pick = (ids: string[]) => ids.reduce((f, id) => applyCovering(f, id), form);

  it('выбранное покрытие ложится на пол и попадает в варианты один раз', () => {
    const result = pick(['a', 'b', 'a']);
    expect(result.variants).toEqual(['a', 'b']);
    expect(result.floor?.productId).toBe('a');
  });

  it('при заполненном списке пол меняется, список — нет', () => {
    const ids = Array.from({ length: MAX_VARIANTS + 1 }, (_, i) => `p${i}`);
    const result = pick(ids);
    expect(result.variants).toHaveLength(MAX_VARIANTS);
    expect(result.floor?.productId).toBe(`p${MAX_VARIANTS}`);
  });

  it('удаление лежащего на полу кладёт соседний, последнего — убирает пол', () => {
    const two = pick(['a', 'b']);
    expect(removeVariant(two, 'b').floor?.productId).toBe('a');
    expect(removeVariant(two, 'a').floor?.productId).toBe('b');
    expect(removeVariant(two, 'a').variants).toEqual(['b']);
    expect(removeVariant(pick(['a']), 'a').floor).toBeNull();
  });

  it('поворот и масштаб сохраняются при смене покрытия', () => {
    const turned = {
      ...pick(['a']),
      floor: { productId: 'a', textureScale: [2, 2] as [number, number], rotationDeg: 45 },
    };
    expect(applyCovering(turned, 'b').floor).toMatchObject({
      rotationDeg: 45,
      textureScale: [2, 2],
    });
  });
});

describe('ракурсы камеры', () => {
  const room = { length: 5, width: 4, height: 2.7 };

  it.each(['inside', 'corner'] as const)('%s: камера внутри комнаты на высоте глаз', (view) => {
    const { position } = cameraFor(view, room, 1.5);
    expect(Math.abs(position[0])).toBeLessThan(room.length / 2);
    expect(Math.abs(position[2])).toBeLessThan(room.width / 2);
    expect(position[1]).toBeCloseTo(1.6);
  });

  it('сверху — над центром', () => {
    const { position, target } = cameraFor('top', room, 1.5);
    expect(position[1]).toBeGreaterThan(room.height * 2);
    expect(position[0]).toBe(0);
    expect(target).toEqual([0, 0, 0]);
  });

  it('в узком окне камера отходит дальше', () => {
    const distance = (aspect: number) => Math.hypot(...cameraFor('angle', room, aspect).position);
    expect(distance(0.5)).toBeGreaterThan(distance(1.8));
  });

  it('в низкой комнате камера не выше потолка', () => {
    expect(cameraFor('inside', { ...room, height: 1.5 }, 1).position[1]).toBeLessThan(1.5);
  });
});
