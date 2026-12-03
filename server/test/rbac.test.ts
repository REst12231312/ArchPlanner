import { describe, expect, it } from 'vitest';
import { can, canManageRole, type Permission, type Role } from '../src/modules/auth/rbac.js';

describe('RBAC', () => {
  it.each<[Role, Permission, boolean]>([
    ['owner', 'company:manage', true],
    ['admin', 'company:manage', false],
    ['manager', 'company:manage', false],
    ['owner', 'members:manage', true],
    ['admin', 'members:manage', true],
    ['manager', 'members:manage', false],
    ['manager', 'members:read', false],
    ['admin', 'catalog:manage', true],
    ['manager', 'catalog:manage', false],
    ['manager', 'catalog:read', true],
    ['manager', 'customers:manage', true],
    ['manager', 'projects:manage', true],
  ])('%s %s → %s', (role, permission, allowed) => {
    expect(can(role, permission)).toBe(allowed);
  });

  it.each<[Role, Role, boolean]>([
    ['owner', 'owner', false],
    ['owner', 'admin', true],
    ['owner', 'manager', true],
    ['admin', 'owner', false],
    ['admin', 'admin', false],
    ['admin', 'manager', true],
    ['manager', 'manager', false],
  ])('%s управляет ролью %s → %s', (actor, target, allowed) => {
    expect(canManageRole(actor, target)).toBe(allowed);
  });
});
