export const ROLES = ['owner', 'admin', 'manager'] as const;
export type Role = (typeof ROLES)[number];

/** Права MVP (ТЗ, раздел 2). Всё, чего нет в списке роли, запрещено. */
const PERMISSIONS = {
  'company:manage': ['owner'],
  'members:read': ['owner', 'admin'],
  'members:manage': ['owner', 'admin'],
  'catalog:read': ['owner', 'admin', 'manager'],
  'catalog:manage': ['owner', 'admin'],
  'customers:manage': ['owner', 'admin', 'manager'],
  'projects:manage': ['owner', 'admin', 'manager'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export const can = (role: Role, permission: Permission): boolean =>
  (PERMISSIONS[permission] as readonly Role[]).includes(role);

/**
 * Какими ролями может управлять сотрудник. Владелец — администраторами и менеджерами,
 * администратор — только менеджерами. Владельца через API нельзя ни назначить, ни изменить.
 */
export const canManageRole = (actor: Role, target: Role): boolean => {
  if (target === 'owner') return false;
  if (actor === 'owner') return true;
  return actor === 'admin' && target === 'manager';
};
