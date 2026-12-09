import { t } from '../i18n';
import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../features/auth/context';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { ImportPage } from '../features/catalog/ImportPage';
import { NewProductPage, ProductPage } from '../features/catalog/ProductPages';
import { CustomerPage, CustomersPage } from '../features/customers/CustomerPages';
import { EstimatePage } from '../features/estimates/EstimatePage';
import { ProjectPage } from '../features/projects/ProjectPage';
import { ProjectsPage } from '../features/projects/ProjectsPage';
import { ProposalsPage } from '../features/quotes/ProposalsPage';
import { QuoteViewPage } from '../features/quotes/QuoteViewPage';
import { QuotePage } from '../features/quotes/QuotePage';
import { CompanyPage } from '../features/settings/CompanyPage';
import { InterfacePage } from '../features/settings/InterfacePage';
import { ProfilePage } from '../features/settings/ProfilePage';
import { QuoteSettingsPage } from '../features/settings/QuoteSettingsPage';
import { OnlyFor, SettingsIndex, SettingsLayout } from '../features/settings/SettingsLayout';
import { StudioPage } from '../features/studio/StudioPage';
import { PasswordForm } from '../features/auth/PasswordForm';
import { TeamPage } from '../features/team/TeamPage';
import { LoginPage, RegisterPage } from '../pages/AuthPages';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { NotFoundPage } from '../pages/SectionPages';
import { DesignerPage } from '../pages/DesignerPage';
import { LogoMark } from '../components/Logo';
import { manageableRoles } from '../shared/roles';

export const App = () => {
  const { state, reload, signOut } = useAuth();

  if (state.status === 'loading') {
    return (
      <p className="splash" role="status">
        <LogoMark size={56} />
        {t('Загрузка…')}
      </p>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="splash" role="alert">
        <p>{state.message}</p>
        <button type="button" onClick={reload}>
          {t('Повторить')}
        </button>
      </div>
    );
  }
  if (state.status === 'anonymous') {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }
  if (state.profile.mustChangePassword) {
    return (
      <main className="auth-form min-h-dvh">
        <div>
          <h1>{t('Смените временный пароль')}</h1>
          <p>{t('Пароль задал другой человек. Придумайте свой, чтобы продолжить.')}</p>
          <PasswordForm onChanged={reload} />
          <p>
            <button type="button" onClick={() => void signOut()}>
              {t('Выйти')}
            </button>
          </p>
        </div>
      </main>
    );
  }
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="designer" element={<DesignerPage />} />
        <Route path="projects/:id" element={<ProjectPage />} />
        <Route path="projects/:id/studio" element={<StudioPage />} />
        <Route path="projects/:id/estimate" element={<EstimatePage />} />
        <Route path="projects/:id/quote" element={<QuotePage />} />
        <Route path="settings" element={<SettingsLayout />}>
          <Route index element={<SettingsIndex />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route
            path="shop"
            element={
              <OnlyFor allow={(r) => r === 'owner'}>
                <CompanyPage />
              </OnlyFor>
            }
          />
          <Route
            path="quotes"
            element={
              <OnlyFor allow={(r) => r === 'owner'}>
                <QuoteSettingsPage />
              </OnlyFor>
            }
          />
          <Route
            path="team"
            element={
              <OnlyFor allow={(r) => manageableRoles(r).length > 0}>
                <TeamPage />
              </OnlyFor>
            }
          />
          <Route path="interface" element={<InterfacePage />} />
        </Route>
        <Route path="proposals" element={<ProposalsPage />} />
        <Route path="quotes/:id" element={<QuoteViewPage />} />
        <Route path="password" element={<Navigate to="/settings/profile" replace />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:id" element={<CustomerPage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="catalog/import" element={<ImportPage />} />
        <Route path="catalog/new" element={<NewProductPage />} />
        <Route path="catalog/:id" element={<ProductPage />} />
        <Route path="team" element={<Navigate to="/settings/team" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/register" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
