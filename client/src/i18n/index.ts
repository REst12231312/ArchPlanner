import en from './en.json';
import kk from './kk.json';

/**
 * Ключом служит сам русский текст: русский работает без словаря, а непереведённая строка на другом
 * языке показывается по-русски. Словари en.json и kk.json пополняет `npm run i18n`.
 *
 * Язык читается один раз при загрузке (многие подписи — константы модулей), поэтому смена языка
 * перезагружает страницу.
 */
export type Language = 'ru' | 'en' | 'kk';

const STORAGE_KEY = 'ap:language';
const dictionaries: Record<Exclude<Language, 'ru'>, Record<string, string>> = { en, kk };

/** Казахский появляется в выборе, только когда в словаре есть переводы. */
export const hasKazakh = Object.values(dictionaries.kk).some(Boolean);

/** Доступные языки; название каждого пишется на нём самом и не переводится. */
export const LANGUAGES: { code: Language; name: string }[] = [
  { code: 'ru', name: 'Русский' },
  { code: 'en', name: 'English' },
  ...(hasKazakh ? [{ code: 'kk' as const, name: 'Қазақша' }] : []),
];

const readLanguage = (): Language => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.some((l) => l.code === stored) ? (stored as Language) : 'ru';
  } catch {
    return 'ru';
  }
};

export const language = readLanguage();

export const setLanguage = (next: Language) => {
  localStorage.setItem(STORAGE_KEY, next);
  location.reload();
};

if (typeof document !== 'undefined') document.documentElement.lang = language;

/** Локаль для дат, чисел и денег. */
export const locale = language === 'kk' ? 'kk-KZ' : language === 'en' ? 'en-GB' : 'ru-KZ';

export const translate = (words: Record<string, string>, text: string, args: readonly unknown[]) =>
  (words[text] || text).replace(/\{(\d+)\}/g, (_, index) => String(args[Number(index)]));

export const t = (text: string, ...args: unknown[]) =>
  translate(language === 'ru' ? {} : dictionaries[language], text, args);

/** Следующий язык по кругу — для кнопки быстрой смены. */
export const nextLanguage =
  LANGUAGES[(LANGUAGES.findIndex((l) => l.code === language) + 1) % LANGUAGES.length]!;
