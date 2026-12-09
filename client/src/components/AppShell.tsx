import {
  Box,
  FileText,
  FolderKanban,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Store,
  UserCog,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Suspense, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth, useProfile } from '../features/auth/context';
import { hasKazakh, language, otherLanguageName, setLanguage, t } from '../i18n';
import { errorMessage } from '../services/api';
import { manageableRoles, ROLE_LABELS } from '../shared/roles';
import { Logo, LogoMark } from './Logo';
import { Skeleton } from './states';

type Item = [to: string, label: string, icon: LucideIcon];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

const NavGroup = ({ title, items }: { title: string; items: Item[] }) => (
  <div className="nav-group">
    <p>{title}</p>
    {items.map(([to, label, Icon]) => (
      <NavLink key={to} to={to} end={to === '/'} className="nav-link" title={label}>
        <Icon size={18} aria-hidden="true" />
        <span className="label">{label}</span>
      </NavLink>
    ))}
  </div>
);

export const AppShell = () => {
  const { signOut } = useAuth();
  const { user, company, role } = useProfile();
  const { pathname } = useLocation();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [failure, setFailure] = useState('');
  // Меню на узком экране закрывается само после перехода.
  const open = openAt === pathname;
  const rail = pathname.endsWith('/studio');

  const work: Item[] = [
    ['/', t('Главная'), LayoutDashboard],
    ['/projects', t('Проекты'), FolderKanban],
    ['/designer', 'Room Designer', Box],
    ['/customers', t('Клиенты'), Users],
    ['/catalog', t('Каталог'), Layers],
    ['/proposals', t('Предложения'), FileText],
  ];
  const settings: Item[] = [
    ...(role === 'owner' ? ([['/settings', t('Реквизиты'), Store]] as Item[]) : []),
    ...(manageableRoles(role).length > 0 ? ([['/team', t('Сотрудники'), UserCog]] as Item[]) : []),
    ['/password', t('Пароль'), KeyRound],
  ];

  return (
    <div className={rail ? 'shell rail' : 'shell'}>
      <div className="mobilebar">
        <Logo />
        <button
          type="button"
          aria-expanded={open}
          aria-label={t('Меню')}
          onClick={() => setOpenAt(open ? null : pathname)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {open && (
        <button
          type="button"
          className="scrim"
          aria-label={t('Закрыть меню')}
          onClick={() => setOpenAt(null)}
        />
      )}

      <div className={open ? 'sidebar open' : 'sidebar'}>
        <div className="px-1.5">{rail ? <LogoMark /> : <Logo />}</div>
        <nav aria-label={t('Разделы')} className="flex flex-col gap-5">
          <NavGroup title={t('Работа')} items={work} />
          <NavGroup title={t('Настройки')} items={settings} />
        </nav>
        <div className="profile">
          <span className="avatar" aria-hidden="true">
            {initials(user.fullName)}
          </span>
          <span className="profile-text">
            <strong>{user.fullName}</strong>
            <span>
              {ROLE_LABELS[role]} · {company.name}
            </span>
          </span>
          <button
            type="button"
            aria-label={t('Выйти')}
            title={t('Выйти')}
            onClick={() => signOut().catch((e) => setFailure(errorMessage(e)))}
          >
            <LogOut size={16} />
          </button>
        </div>
        {hasKazakh && (
          <button type="button" onClick={() => setLanguage(language === 'kk' ? 'ru' : 'kk')}>
            {otherLanguageName}
          </button>
        )}
      </div>

      <main className="content">
        {failure && (
          <p className="alert" role="alert">
            {failure}
          </p>
        )}
        <Suspense fallback={<Skeleton />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
};
