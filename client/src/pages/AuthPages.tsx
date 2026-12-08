import { Check } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Field } from '../components/Field';
import { Logo } from '../components/Logo';
import { PasswordField } from '../components/PasswordField';
import { useForm } from '../components/useForm';
import { useAuth } from '../features/auth/context';
import { t } from '../i18n';
import { loginSchema, registerSchema } from '../shared/forms';

const FEATURES = [
  t('Покрытие в комнате клиента — в 3D'),
  t('Точный расчёт упаковок и стоимости'),
  t('Коммерческое предложение в PDF'),
];

const AuthLayout = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="auth">
    <section className="auth-brand">
      <Logo />
      <div className="pitch">
        <h2>{t('Продавайте пол так, чтобы клиент его увидел')}</h2>
        <p>{t('Рабочее место менеджера магазина напольных покрытий.')}</p>
        <ul>
          {FEATURES.map((feature) => (
            <li key={feature}>
              <Check size={18} aria-hidden="true" />
              {feature}
            </li>
          ))}
        </ul>
      </div>
      <p className="pitch">Professional Interior Sales Platform</p>
    </section>
    <section className="auth-form">
      <div>
        <h1>{title}</h1>
        {children}
      </div>
    </section>
  </main>
);

const Failure = ({ message }: { message: string }) =>
  message ? (
    <p className="alert" role="alert">
      {message}
    </p>
  ) : null;

export const LoginPage = () => {
  const { signIn } = useAuth();
  const form = useForm(loginSchema, (data) => signIn('/auth/login', data));
  const [help, setHelp] = useState(false);

  return (
    <AuthLayout title={t('Вход')}>
      <form onSubmit={form.onSubmit} noValidate>
        <Failure message={form.failure} />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          error={form.errors.email}
        />
        <PasswordField
          label={t('Пароль')}
          name="password"
          autoComplete="current-password"
          error={form.errors.password}
        />
        <div className="auth-row">
          <label className="check">
            <input type="checkbox" name="remember" />
            {t('Запомнить меня на 30 дней')}
          </label>
          <button
            type="button"
            className="link"
            aria-expanded={help}
            onClick={() => setHelp((v) => !v)}
          >
            {t('Забыли пароль?')}
          </button>
        </div>
        {help && (
          <p className="note" role="status">
            {t(
              'Сотрудник: попросите владельца или администратора задать временный пароль в разделе «Сотрудники». Владелец: обратитесь в поддержку сервиса.',
            )}
          </p>
        )}
        <button className="primary" type="submit" disabled={form.pending}>
          {form.pending ? t('Входим…') : t('Войти')}
        </button>
      </form>
      <p className="mt-5">
        {t('Нет компании в системе?')} <Link to="/register">{t('Зарегистрировать')}</Link>
      </p>
    </AuthLayout>
  );
};

export const RegisterPage = () => {
  const { signIn } = useAuth();
  const form = useForm(registerSchema, (data) => signIn('/auth/register', data));

  return (
    <AuthLayout title={t('Регистрация компании')}>
      <form onSubmit={form.onSubmit} noValidate>
        <Failure message={form.failure} />
        <Field
          label={t('Название компании')}
          name="companyName"
          autoComplete="organization"
          error={form.errors.companyName}
        />
        <Field
          label={t('Ваше имя')}
          name="fullName"
          autoComplete="name"
          error={form.errors.fullName}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          error={form.errors.email}
        />
        <PasswordField
          label={t('Пароль (от 10 символов)')}
          name="password"
          autoComplete="new-password"
          error={form.errors.password}
        />
        <button className="primary" type="submit" disabled={form.pending}>
          {form.pending ? t('Создаём…') : t('Создать компанию')}
        </button>
      </form>
      <p className="mt-5">
        {t('Уже есть аккаунт?')} <Link to="/login">{t('Войти')}</Link>
      </p>
    </AuthLayout>
  );
};
