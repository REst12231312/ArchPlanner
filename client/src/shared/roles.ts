import { t } from '../i18n';
export type Role = 'owner' | 'admin' | 'manager';

export const ROLE_LABELS: Record<Role, string> = {
  owner: t('Владелец'),
  admin: t('Администратор'),
  manager: t('Менеджер'),
};

/** Только для отображения кнопок. Права проверяет backend. */
export const manageableRoles = (actor: Role): Exclude<Role, 'owner'>[] =>
  actor === 'owner' ? ['admin', 'manager'] : actor === 'admin' ? ['manager'] : [];

export const canManageCatalog = (role: Role) => role !== 'manager';
