import { t } from '../../i18n';
import { useState } from 'react';
import { Navigate } from 'react-router';
import { z } from 'zod';
import { Field } from '../../components/Field';
import { LoadState } from '../../components/states';
import { useForm } from '../../components/useForm';
import { useResource } from '../../components/useResource';
import { api } from '../../services/api';
import { email, name } from '../../shared/forms';
import { useProfile } from '../auth/context';
import { FileUpload } from '../catalog/FileUpload';
import type { Company } from './model';

const schema = z.object({
  name,
  bin: z
    .string()
    .trim()
    .regex(/^(\d{12})?$/, t('БИН/ИИН — 12 цифр')),
  address: z.string().max(300),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[\d\s()-]{5,31})?$/, t('Некорректный телефон')),
  email: z.union([z.literal(''), email]),
});

const CompanyForm = ({ company, onSaved }: { company: Company; onSaved: () => void }) => {
  const [logo, setLogo] = useState(company.logo);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');
  const form = useForm(schema, async (data) => {
    setNotice('');
    await api('/company', { method: 'PATCH', body: { ...data, logoFileId: logo?.id ?? null } });
    setNotice(t('Реквизиты сохранены'));
    onSaved();
  });
  const e = form.errors;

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
        label={t('Название компании')}
        name="name"
        defaultValue={company.name}
        error={e.name}
      />
      <Field label={t('БИН/ИИН')} name="bin" defaultValue={company.bin ?? ''} error={e.bin} />
      <Field
        label={t('Адрес')}
        name="address"
        defaultValue={company.address ?? ''}
        error={e.address}
      />
      <Field label={t('Телефон')} name="phone" defaultValue={company.phone ?? ''} error={e.phone} />
      <Field label="Email" name="email" defaultValue={company.email ?? ''} error={e.email} />
      <FileUpload
        label={t('Логотип')}
        purpose="logo"
        value={logo}
        onChange={setLogo}
        onBusy={setUploading}
      />
      <button className="primary" type="submit" disabled={form.pending || uploading}>
        {form.pending ? t('Сохраняем…') : t('Сохранить')}
      </button>
    </form>
  );
};

export const CompanyPage = () => {
  const { role } = useProfile();
  const resource = useResource<{ company: Company }>('/company');
  if (role !== 'owner') return <Navigate to="/" replace />;
  return (
    <div className="page">
      <h1>{t('Реквизиты компании')}</h1>
      <p className="hint">
        {t('Попадают в коммерческие предложения. Уже выпущенные предложения не меняются.')}
      </p>
      <LoadState {...resource} />
      {resource.data && <CompanyForm company={resource.data.company} onSaved={resource.reload} />}
    </div>
  );
};
