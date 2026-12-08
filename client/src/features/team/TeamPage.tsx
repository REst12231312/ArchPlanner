import { t } from '../../i18n';
import { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import { Field } from '../../components/Field';
import { useForm } from '../../components/useForm';
import { api, errorMessage } from '../../services/api';
import { memberSchema, newPassword } from '../../shared/forms';
import { manageableRoles, ROLE_LABELS, type Role } from '../../shared/roles';
import { useProfile } from '../auth/context';

interface Member {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  status: 'active' | 'disabled';
}

interface MemberList {
  items: Member[];
  pageInfo: { page: number; limit: number; total: number };
}

const resetSchema = z.object({ password: newPassword });

const ResetPassword = (props: { member: Member; onClose: () => void; onDone: () => void }) => {
  const form = useForm(resetSchema, async (data) => {
    await api(`/members/${props.member.id}/password`, { method: 'POST', body: data });
    props.onDone();
  });
  return (
    <form className="card" onSubmit={form.onSubmit} noValidate>
      <h2>
        {t('Новый временный пароль:')} {props.member.fullName}
      </h2>
      <p className="hint">
        {t('Сотрудник выйдет из системы и сменит пароль при следующем входе.')}
      </p>
      {form.failure && (
        <p className="alert" role="alert">
          {form.failure}
        </p>
      )}
      <Field
        label={t('Временный пароль для сброса')}
        name="password"
        type="password"
        autoComplete="new-password"
        error={form.errors.password}
      />
      <button type="submit" disabled={form.pending}>
        {form.pending ? t('Сохраняем…') : t('Задать пароль')}
      </button>{' '}
      <button type="button" onClick={props.onClose}>
        {t('Отмена')}
      </button>
    </form>
  );
};

export const TeamPage = () => {
  const { role, user } = useProfile();
  const allowed = manageableRoles(role);
  const [page, setPage] = useState(1);
  const [list, setList] = useState<MemberList | null>(null);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [resetting, setResetting] = useState<Member | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await api<MemberList>(`/members?page=${page}&limit=20`));
      setFailure('');
    } catch (error) {
      setFailure(errorMessage(error));
    }
  }, [page]);

  useEffect(() => {
    void load();
  }, [load]);

  const form = useForm(memberSchema, async (data) => {
    setNotice('');
    await api('/members', { method: 'POST', body: data });
    setNotice(t('Сотрудник {0} добавлен', data.fullName));
    await load();
  });

  const update = async (member: Member, body: { role?: Role; status?: Member['status'] }) => {
    setBusy(member.id);
    setNotice('');
    try {
      await api(`/members/${member.id}`, { method: 'PATCH', body });
      await load();
      setNotice(t('Изменения сохранены'));
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy('');
    }
  };

  const pages = list ? Math.max(1, Math.ceil(list.pageInfo.total / list.pageInfo.limit)) : 1;

  return (
    <div className="page">
      <h1>{t('Сотрудники')}</h1>
      {failure && (
        <p className="alert" role="alert">
          {failure}{' '}
          <button type="button" onClick={() => void load()}>
            {t('Повторить')}
          </button>
        </p>
      )}
      <p className="success" role="status">
        {notice}
      </p>

      {!list && !failure && <p role="status">{t('Загрузка…')}</p>}
      {list && list.items.length === 0 && <p>{t('Сотрудников нет.')}</p>}
      {list && list.items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>{t('Имя')}</th>
              <th>Email</th>
              <th>{t('Роль')}</th>
              <th>{t('Статус')}</th>
              <th>{t('Действия')}</th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((member) => {
              const editable =
                member.email !== user.email && allowed.includes(member.role as 'admin' | 'manager');
              return (
                <tr key={member.id}>
                  <td>{member.fullName}</td>
                  <td>{member.email}</td>
                  <td>
                    {editable && allowed.length > 1 ? (
                      <select
                        aria-label={t('Роль: {0}', member.fullName)}
                        value={member.role}
                        disabled={busy === member.id}
                        onChange={(e) => void update(member, { role: e.target.value as Role })}
                      >
                        {allowed.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      ROLE_LABELS[member.role]
                    )}
                  </td>
                  <td>{member.status === 'active' ? t('Активен') : t('Отключён')}</td>
                  <td>
                    {editable && (
                      <button
                        type="button"
                        disabled={busy === member.id}
                        onClick={() =>
                          void update(member, {
                            status: member.status === 'active' ? 'disabled' : 'active',
                          })
                        }
                      >
                        {member.status === 'active' ? t('Отключить') : t('Включить')}
                      </button>
                    )}{' '}
                    {editable && (
                      <button type="button" onClick={() => setResetting(member)}>
                        {t('Сбросить пароль')}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {pages > 1 && (
        <p>
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('Назад')}
          </button>{' '}
          {page} {t('из')} {pages}{' '}
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            {t('Далее')}
          </button>
        </p>
      )}

      {resetting && (
        <ResetPassword
          key={resetting.id}
          member={resetting}
          onClose={() => setResetting(null)}
          onDone={() => {
            setNotice(t('Временный пароль для {0} задан', resetting.fullName));
            setResetting(null);
          }}
        />
      )}

      <form className="card" onSubmit={form.onSubmit} noValidate>
        <h2>{t('Добавить сотрудника')}</h2>
        {form.failure && (
          <p className="alert" role="alert">
            {form.failure}
          </p>
        )}
        <Field label={t('Имя')} name="fullName" autoComplete="off" error={form.errors.fullName} />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="off"
          error={form.errors.email}
        />
        <Field
          label={t('Временный пароль (от 10 символов)')}
          name="password"
          type="password"
          autoComplete="new-password"
          error={form.errors.password}
        />
        <div className="field">
          <label htmlFor="role">{t('Роль')}</label>
          <select id="role" name="role" defaultValue="manager">
            {allowed.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <button className="primary" type="submit" disabled={form.pending}>
          {form.pending ? t('Добавляем…') : t('Добавить')}
        </button>
      </form>
    </div>
  );
};
