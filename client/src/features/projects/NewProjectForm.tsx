import { t } from '../../i18n';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';
import { Field } from '../../components/Field';
import { LoadState, type PageInfo } from '../../components/states';
import { useDebounced } from '../../components/useDebounced';
import { useForm } from '../../components/useForm';
import { useResource } from '../../components/useResource';
import { api } from '../../services/api';
import { name } from '../../shared/forms';
import type { Customer } from '../customers/model';
import type { Project } from './model';

const schema = z.object({
  name,
  customerId: z.string({ error: t('Выберите клиента') }).min(1, t('Выберите клиента')),
});

const CustomerPicker = ({ error }: { error: string | undefined }) => {
  const [search, setSearch] = useState('');
  const query = useDebounced(search);
  const params = new URLSearchParams({ limit: '50' });
  if (query.trim()) params.set('query', query.trim());
  const list = useResource<{ items: Customer[]; pageInfo: PageInfo }>(`/customers?${params}`);

  return (
    <div className="field">
      <label htmlFor="customer-search">{t('Клиент')}</label>
      <input
        id="customer-search"
        type="search"
        placeholder={t('Поиск клиента')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        // Enter в поиске не должен отправлять форму проекта.
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      />
      <LoadState {...list} />
      {list.data && list.data.items.length > 0 && (
        <select name="customerId" aria-label={t('Выбор клиента')}>
          {list.data.items.map((c) => (
            <option key={c.id} value={c.id}>
              {[c.name, c.phone].filter(Boolean).join(' · ')}
            </option>
          ))}
        </select>
      )}
      {list.data && list.data.items.length === 0 && (
        <p>
          {t('Клиент не найден.')} <Link to="/customers">{t('Добавить клиента')}</Link>
        </p>
      )}
      {list.data && list.data.pageInfo.total > list.data.items.length && (
        <span className="hint">{t('Показаны не все: уточните поиск.')}</span>
      )}
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
};

export const NewProjectForm = ({ customerId }: { customerId?: string }) => {
  const navigate = useNavigate();
  const form = useForm(schema, async (data) => {
    const result = await api<{ project: Project }>('/projects', { method: 'POST', body: data });
    await navigate(`/projects/${result.project.id}`);
  });

  return (
    <form className="card" onSubmit={form.onSubmit} noValidate>
      <h2>{t('Новый проект')}</h2>
      {form.failure && (
        <p className="alert" role="alert">
          {form.failure}
        </p>
      )}
      {customerId ? (
        <input type="hidden" name="customerId" value={customerId} />
      ) : (
        <CustomerPicker error={form.errors.customerId} />
      )}
      <Field label={t('Название проекта')} name="name" error={form.errors.name} />
      <button className="primary" type="submit" disabled={form.pending}>
        {form.pending ? t('Создаём…') : t('Создать проект')}
      </button>
    </form>
  );
};
