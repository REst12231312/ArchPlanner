import { locale } from '../i18n';
/** Деньги хранятся и передаются целыми тиынами; строка ввода разбирается без float-арифметики. */
export const parseMoney = (raw: string): number => {
  const match = /^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(raw.replace(/\s/g, ''));
  if (!match) return Number.NaN;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
};

export const moneyInput = (minor: number) => {
  const tiyn = minor % 100;
  const tenge = (minor - tiyn) / 100;
  return tiyn ? `${tenge},${String(tiyn).padStart(2, '0')}` : String(tenge);
};

export const formatMoney = (minor: number, language = locale) =>
  new Intl.NumberFormat(language, {
    style: 'currency',
    currency: 'KZT',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: minor % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(minor / 100);
