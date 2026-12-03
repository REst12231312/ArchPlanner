import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Field } from '../components/Field';
import { useForm } from '../components/useForm';
import { useAuth } from '../features/auth/context';
import { loginSchema, registerSchema } from '../shared/forms';

const AuthLayout = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="auth">
    <div className="card">
      <p className="brand">ArchPlanner Sales</p>
      <h1>{title}</h1>
      {children}
    </div>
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

  return (
    <AuthLayout title="Вход">
      <form onSubmit={form.onSubmit} noValidate>
        <Failure message={form.failure} />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          error={form.errors.email}
        />
        <Field
          label="Пароль"
          name="password"
          type="password"
          autoComplete="current-password"
          error={form.errors.password}
        />
        <button className="primary" type="submit" disabled={form.pending}>
          {form.pending ? 'Входим…' : 'Войти'}
        </button>
      </form>
      <p>
        Нет компании в системе? <Link to="/register">Зарегистрировать</Link>
      </p>
    </AuthLayout>
  );
};

export const RegisterPage = () => {
  const { signIn } = useAuth();
  const form = useForm(registerSchema, (data) => signIn('/auth/register', data));

  return (
    <AuthLayout title="Регистрация компании">
      <form onSubmit={form.onSubmit} noValidate>
        <Failure message={form.failure} />
        <Field
          label="Название компании"
          name="companyName"
          autoComplete="organization"
          error={form.errors.companyName}
        />
        <Field label="Ваше имя" name="fullName" autoComplete="name" error={form.errors.fullName} />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          error={form.errors.email}
        />
        <Field
          label="Пароль (от 10 символов)"
          name="password"
          type="password"
          autoComplete="new-password"
          error={form.errors.password}
        />
        <button className="primary" type="submit" disabled={form.pending}>
          {form.pending ? 'Создаём…' : 'Создать компанию'}
        </button>
      </form>
      <p>
        Уже есть аккаунт? <Link to="/login">Войти</Link>
      </p>
    </AuthLayout>
  );
};
