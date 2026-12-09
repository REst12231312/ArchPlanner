import type { FileLinks } from '../catalog/model';

export interface Company {
  name: string;
  currency: string;
  bin: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo: FileLinks | null;
  quoteValidityDays: number;
  defaultTerms: string | null;
  /** Названия незаполненных обязательных реквизитов. */
  missingForQuote: string[];
}
