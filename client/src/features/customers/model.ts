import { t } from '../../i18n';
import { z } from 'zod';
import { email, name } from '../../shared/forms';

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export const customerFormSchema = z.object({
  name,
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[\d\s()-]{5,31})?$/, t('Некорректный телефон')),
  email: z.union([z.literal(''), email]),
  notes: z.string().max(2000),
});
