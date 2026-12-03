import { describe, expect, it } from 'vitest';
import { checkDraft } from './roomDraft';

const draft = { name: 'Гостиная', length: '5', width: '4', height: '2,7' };

describe('черновик комнаты', () => {
  it('переводит ввод в формат API', () => {
    expect(checkDraft(draft)).toEqual({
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
    expect(checkDraft({ ...draft, ...patch }).ok).toBe(false);
  });
});
