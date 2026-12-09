import { NavLink, Navigate, Outlet } from 'react-router';
import { t } from '../../i18n';
import { manageableRoles } from '../../shared/roles';
import { useProfile } from '../auth/context';

/** Один раздел «Настройки»: вкладки зависят от роли, остальное закрыто и на сервере. */
export const SettingsLayout = () => {
  const { role } = useProfile();
  const tabs: [string, string][] = [
    ['profile', t('Профиль')],
    ...(role === 'owner'
      ? ([
          ['shop', t('Магазин')],
          ['quotes', t('Предложения')],
        ] as [string, string][])
      : []),
    ...(manageableRoles(role).length > 0
      ? ([['team', t('Сотрудники')]] as [string, string][])
      : []),
    ['interface', t('Интерфейс')],
  ];

  return (
    <div className="page">
      <h1>{t('Настройки')}</h1>
      <nav className="tabs" aria-label={t('Разделы настроек')}>
        {tabs.map(([to, label]) => (
          <NavLink key={to} to={`/settings/${to}`}>
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
};

export const SettingsIndex = () => <Navigate to="/settings/profile" replace />;

/** Страница вкладки, доступная только указанным ролям. */
export const OnlyFor = (props: {
  allow: (role: ReturnType<typeof useProfile>['role']) => boolean;
  children: React.ReactNode;
}) => {
  const { role } = useProfile();
  return props.allow(role) ? props.children : <Navigate to="/settings/profile" replace />;
};
