import { z } from 'zod';
import { Field } from '../../components/Field';
import { useToast } from '../../components/toast';
import { useForm } from '../../components/useForm';
import { t } from '../../i18n';
import { api } from '../../services/api';
import { name } from '../../shared/forms';
import { ROLE_LABELS } from '../../shared/roles';
import { useAuth, useProfile } from '../auth/context';
import { PasswordForm } from '../auth/PasswordForm';

const schema = z.object({ fullName: name });

export const ProfilePage = () => {
  const { user, role, company } = useProfile();
  const { reload } = useAuth();
  const notify = useToast();
  const form = useForm(schema, async (data) => {
    await api('/me', { method: 'PATCH', body: data });
    notify(t('Профиль сохранён'));
    reload();
  });

  return (
    <div className="settings-grid">
      <section>
        <h2>{t('Профиль')}</h2>
        <form className="card" onSubmit={form.onSubmit} noValidate>
          {form.failure && (
            <p className="alert" role="alert">
              {form.failure}
            </p>
          )}
          <Field
            label={t('Ваше имя')}
            name="fullName"
            defaultValue={user.fullName}
            error={form.errors.fullName}
          />
          <dl>
            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>{t('Роль')}</dt>
              <dd>{ROLE_LABELS[role]}</dd>
            </div>
            <div>
              <dt>{t('Компания')}</dt>
              <dd>{company.name}</dd>
            </div>
          </dl>
          <p className="hint">{t('Email — это логин, поэтому изменить его здесь нельзя.')}</p>
          <button className="primary" type="submit" disabled={form.pending}>
            {t('Сохранить')}
          </button>
        </form>
      </section>
      <section>
        <h2>{t('Смена пароля')}</h2>
        <PasswordForm />
      </section>
    </div>
  );
};
