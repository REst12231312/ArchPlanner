import { useState } from 'react';
import { z } from 'zod';
import { Field } from '../../components/Field';
import { useForm } from '../../components/useForm';
import { api } from '../../services/api';
import { newPassword } from '../../shared/forms';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Введите текущий пароль'),
    newPassword,
    repeat: z.string(),
  })
  .refine((v) => v.newPassword === v.repeat, { path: ['repeat'], message: 'Пароли не совпадают' })
  .refine((v) => v.newPassword !== v.currentPassword, {
    path: ['newPassword'],
    message: 'Новый пароль должен отличаться',
  });

export const PasswordForm = ({ onChanged }: { onChanged?: () => void }) => {
  const [notice, setNotice] = useState('');
  const form = useForm(schema, async ({ currentPassword, newPassword: next }) => {
    setNotice('');
    await api('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword: next },
    });
    setNotice('Пароль изменён. Другие устройства вышли из системы.');
    onChanged?.();
  });

  return (
    <form className="card" onSubmit={form.onSubmit} noValidate>
      <p className="success" role="status">
        {notice}
      </p>
      {form.failure && (
        <p className="alert" role="alert">
          {form.failure}
        </p>
      )}
      <Field
        label="Текущий пароль"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={form.errors.currentPassword}
      />
      <Field
        label="Новый пароль (от 10 символов)"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        error={form.errors.newPassword}
      />
      <Field
        label="Повторите новый пароль"
        name="repeat"
        type="password"
        autoComplete="new-password"
        error={form.errors.repeat}
      />
      <button className="primary" type="submit" disabled={form.pending}>
        {form.pending ? 'Сохраняем…' : 'Сменить пароль'}
      </button>
    </form>
  );
};
