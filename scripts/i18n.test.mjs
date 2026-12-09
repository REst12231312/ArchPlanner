import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { translate } from '../client/src/i18n/index.ts';
import { collectKeys, DICTIONARY, DICTIONARY_EN, untranslatedFiles } from './i18n.mjs';

describe('локализация', () => {
  it('в интерфейсе нет русских текстов мимо t()', () => {
    const left = untranslatedFiles().map((f) => `${f.file}: ${f.found[0]?.text}`);
    expect(left).toEqual([]);
  });

  it('словарь kk.json соответствует коду (обновление: npm run i18n)', () => {
    const dictionary = JSON.parse(readFileSync(DICTIONARY, 'utf8'));
    expect(Object.keys(dictionary)).toEqual(collectKeys());
  });

  it('словарь en.json полный: у каждого ключа есть английский текст с теми же параметрами', () => {
    const dictionary = JSON.parse(readFileSync(DICTIONARY_EN, 'utf8'));
    expect(Object.keys(dictionary)).toEqual(collectKeys());
    const params = (text) => (text.match(/{d+}/g) ?? []).sort().join();
    const bad = Object.entries(dictionary).filter(
      ([key, value]) => !value || params(key) !== params(value),
    );
    expect(bad).toEqual([]);
  });

  it('перевод подставляет параметры, а без перевода остаётся русский', () => {
    const words = { 'Смета № {0} из {1}': '{1} / {0}', Пусто: '' };
    expect(translate(words, 'Смета № {0} из {1}', [2, 5])).toBe('5 / 2');
    expect(translate(words, 'Пусто', [])).toBe('Пусто');
    expect(translate({}, 'Нет в словаре {0}', ['x'])).toBe('Нет в словаре x');
  });
});
