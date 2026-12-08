import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from '../components/AppShell';
import { useAuth, useProfile } from '../features/auth/context';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { NewProductPage, ProductPage } from '../features/catalog/ProductPages';
import { CustomerPage, CustomersPage } from '../features/customers/CustomerPages';
import { EstimatePage } from '../features/estimates/EstimatePage';
import { ProjectPage } from '../features/projects/ProjectPage';
import { ProjectsPage } from '../features/projects/ProjectsPage';
import { QuotePage } from '../features/quotes/QuotePage';
import { CompanyPage } from '../features/settings/CompanyPage';
import { StudioPage } from '../features/studio/StudioPage';
import { PasswordForm } from '../features/auth/PasswordForm';
import { TeamPage } from '../features/team/TeamPage';
import { LoginPage, RegisterPage } from '../pages/AuthPages';
import { DashboardPage, NotFoundPage } from '../pages/SectionPages';
import { manageableRoles } from '../shared/roles';

const TeamRoute = () => {
  const { role } = useProfile();
  return manageableRoles(role).length > 0 ? <TeamPage /> : <Navigate to="/" replace />;
};

export const App = () => {
  const { state, reload, signOut } = useAuth();

  if (state.status === 'loading') {
    return (
      <p className="splash" role="status">
        Загрузка…
      </p>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="splash" role="alert">
        <p>{state.message}</p>
        <button type="button" onClick={reload}>
          Повторить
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
      <main className="auth">
        <div>
          <h1>Смените временный пароль</h1>
          <p>Пароль задал другой человек. Придумайте свой, чтобы продолжить.</p>
          <PasswordForm onChanged={reload} />
          <p>
            <button type="button" onClick={() => void signOut()}>
              Выйти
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
        <Route path="projects/:id" element={<ProjectPage />} />
        <Route path="projects/:id/studio" element={<StudioPage />} />
        <Route path="projects/:id/estimate" element={<EstimatePage />} />
        <Route path="projects/:id/quote" element={<QuotePage />} />
        <Route path="settings" element={<CompanyPage />} />
        <Route
          path="password"
          element={
            <div className="page">
              <h1>Смена пароля</h1>
              <PasswordForm />
            </div>
          }
        />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:id" element={<CustomerPage />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="catalog/new" element={<NewProductPage />} />
        <Route path="catalog/:id" element={<ProductPage />} />
        <Route path="team" element={<TeamRoute />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/register" element={<Navigate to="/" replace />} />
    </Routes>
  );
};
