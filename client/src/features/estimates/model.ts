import { parseDimension } from '../../shared/room';
import type { Product } from '../catalog/model';

export interface Calculation {
  input: {
    roomName: string;
    roomVersion: number;
    lengthM: string;
    widthM: string;
    areaM2: string;
    wastePercent: string;
    wasteOverridden: boolean;
    areaWithWasteM2: string;
    coverageM2: string | null;
  };
  totalMinor: number;
  items: {
    product: { productId: string; name: string; sku: string | null; packAreaM2: string | null };
    quantity: string;
    unit: Product['saleUnit'];
    packCount: number | null;
    priceMinor: number;
    lineTotalMinor: number;
  }[];
}

export interface Estimate extends Calculation {
  id: string;
  version: number;
  createdAt: string;
  createdByName: string;
}

/** Числа приходят точными десятичными строками: показываем их без преобразования во float. */
export const decimal = (value: string) => value.replace('.', ',');

export const WASTE_MAX = 50;

/** Проверка для удобства; сервер повторяет её сам. */
export const parseWaste = (raw: string): number | null => {
  const value = parseDimension(raw);
  const twoDecimals = /^\s*\d+([.,]\d{1,2})?\s*$/.test(raw);
  return twoDecimals && value >= 0 && value <= WASTE_MAX ? value : null;
};
