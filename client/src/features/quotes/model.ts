import { parseMoney } from '../../shared/money';

export interface QuoteDocument {
  /** null — предпросмотр: номер присвоит сервер при выпуске. */
  number: string | null;
  revisionOf: string | null;
  issuedOn: string;
  validUntil: string;
  company: {
    name: string;
    bin: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
  };
  customer: { name: string; phone: string | null; email: string | null };
  projectName: string;
  managerName: string;
  terms: string | null;
  room: {
    roomName: string;
    lengthM: string;
    widthM: string;
    heightM: string;
    areaM2: string;
    wastePercent: string;
    areaWithWasteM2: string;
    coverageM2: string | null;
  };
  items: {
    name: string;
    sku: string | null;
    quantity: string;
    unit: 'pack' | 'm2';
    priceMinor: number;
    lineTotalMinor: number;
  }[];
  subtotalMinor: number;
  discountPercent: number;
  discountMinor: number;
  extras: Extra[];
  totalMinor: number;
}

export interface Quote extends QuoteDocument {
  id: string;
  number: string;
  projectId: string;
  estimateId: string;
  createdByName: string;
}

export interface Extra {
  label: string;
  amountMinor: number;
}

export const MAX_EXTRAS = 10;

export interface ExtraRow {
  key: number;
  label: string;
  amount: string;
}

/** Пустые строки пропускаются; частично заполненная или неверная — ошибка. */
export const parseExtras = (rows: ExtraRow[]) => {
  const extras: Extra[] = [];
  const errors: Record<number, string> = {};
  for (const row of rows) {
    const label = row.label.trim();
    if (!label && !row.amount.trim()) continue;
    const amountMinor = parseMoney(row.amount);
    if (!label) errors[row.key] = 'label';
    else if (!(amountMinor > 0)) errors[row.key] = 'amount';
    else extras.push({ label, amountMinor });
  }
  return { extras, errors };
};

export const dateLabel = (iso: string) => iso.split('-').reverse().join('.');

export const pdfUrl = (id: string) => `/api/v1/quotes/${id}/pdf`;
