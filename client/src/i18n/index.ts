import kk from './kk.json';

/**
 * Ключом служит сам русский текст: русский работает без словаря, а непереведённая строка на
 * казахском показывается по-русски. Словарь kk.json пополняет `npm run i18n`.
 *
 * Язык читается один раз при загрузке (многие подписи — константы модулей), поэтому смена языка
 * перезагружает страницу.
 */
export type Language = 'ru' | 'kk';

const STORAGE_KEY = 'ap:language';
const dictionary = kk as Record<string, string>;

const readLanguage = (): Language => {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'kk' ? 'kk' : 'ru';
  } catch {
    return 'ru';
  }
};

export const language = readLanguage();

export const setLanguage = (next: Language) => {
  localStorage.setItem(STORAGE_KEY, next);
  location.reload();
};

/** Переключатель языка появляется, только когда в словаре есть переводы. */
export const hasKazakh = Object.values(dictionary).some(Boolean);

/** Локаль для дат, чисел и денег. */
export const locale = language === 'kk' ? 'kk-KZ' : 'ru-KZ';

export const translate = (words: Record<string, string>, text: string, args: readonly unknown[]) =>
  (words[text] || text).replace(/\{(\d+)\}/g, (_, index) => String(args[Number(index)]));

export const t = (text: string, ...args: unknown[]) =>
  translate(language === 'kk' ? dictionary : {}, text, args);

/** Название другого языка пишется на нём самом и не переводится. */
export const otherLanguageName = language === 'kk' ? 'Русский' : 'Қазақша';
