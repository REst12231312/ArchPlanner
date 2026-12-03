export type Role = 'owner' | 'admin' | 'manager';

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Владелец',
  admin: 'Администратор',
  manager: 'Менеджер',
};

/** Только для отображения кнопок. Права проверяет backend. */
export const manageableRoles = (actor: Role): Exclude<Role, 'owner'>[] =>
  actor === 'owner' ? ['admin', 'manager'] : actor === 'admin' ? ['manager'] : [];

export const canManageCatalog = (role: Role) => role !== 'manager';
