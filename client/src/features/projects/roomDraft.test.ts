import { describe, expect, it } from 'vitest';
import { checkDraft, isDirty, toDraft } from './roomDraft';

const room = {
  id: 'r',
  projectId: 'p',
  name: 'Гостиная',
  lengthM: 5,
  widthM: 4,
  heightM: 2.7,
  version: 1,
};

describe('черновик комнаты', () => {
  it('сохранённая комната не считается изменённой', () => {
    expect(isDirty(toDraft(room), room)).toBe(false);
    expect(isDirty({ ...toDraft(room), length: '5,000' }, room)).toBe(false);
  });

  it.each([{ length: '6' }, { height: '' }, { name: 'Кухня' }])(
    'замечает изменение %o',
    (patch) => {
      expect(isDirty({ ...toDraft(room), ...patch }, room)).toBe(true);
    },
  );

  it('переводит ввод в формат API', () => {
    expect(checkDraft(toDraft(room))).toEqual({
      ok: true,
      body: { name: 'Гостиная', lengthM: 5, widthM: 4, heightM: 2.7 },
    });
  });

  it.each([
    { length: '0' },
    { width: 'abc' },
    { height: '99' },
    { length: '5,0001' },
    { name: ' ' },
  ])('отклоняет %o', (patch) => {
    expect(checkDraft({ ...toDraft(room), ...patch }).ok).toBe(false);
  });
});
