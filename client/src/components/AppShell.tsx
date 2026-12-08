import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAuth, useProfile } from '../features/auth/context';
import { errorMessage } from '../services/api';
import { manageableRoles, ROLE_LABELS } from '../shared/roles';

export const AppShell = () => {
  const { signOut } = useAuth();
  const { user, company, role } = useProfile();
  const [failure, setFailure] = useState('');

  const links = [
    ['/', 'Главная'],
    ['/projects', 'Проекты'],
    ['/customers', 'Клиенты'],
    ['/catalog', 'Каталог'],
    ...(manageableRoles(role).length > 0 ? [['/team', 'Сотрудники']] : []),
    ...(role === 'owner' ? [['/settings', 'Реквизиты']] : []),
  ] as [string, string][];

  return (
    <div className="shell">
      <header className="topbar">
        <strong>ArchPlanner Sales</strong>
        <span className="company">{company.name}</span>
        <span>
          {user.fullName} · {ROLE_LABELS[role]}
        </span>
        <Link to="/password">Пароль</Link>
        <button type="button" onClick={() => signOut().catch((e) => setFailure(errorMessage(e)))}>
          Выйти
        </button>
      </header>
      <nav aria-label="Разделы">
        {links.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/'}>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="content">
        {failure && (
          <p className="alert" role="alert">
            {failure}
          </p>
        )}
        <Suspense fallback={<p role="status">Загрузка…</p>}>
          <Outlet />
        </Suspense>
      </div>
    </div>
  );
};
