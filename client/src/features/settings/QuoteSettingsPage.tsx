import { z } from 'zod';
import { TextArea } from '../../components/TextArea';
import { Field } from '../../components/Field';
import { LoadState } from '../../components/states';
import { useToast } from '../../components/toast';
import { useForm } from '../../components/useForm';
import { useResource } from '../../components/useResource';
import { t } from '../../i18n';
import { api } from '../../services/api';
import type { Company } from './model';

const schema = z.object({
  quoteValidityDays: z
    .string()
    .regex(/^\d{1,2}$/, t('Целое число дней от 1 до 90'))
    .transform(Number)
    .pipe(z.number().min(1, t('Не меньше 1 дня')).max(90, t('Не больше 90 дней'))),
  defaultTerms: z.string().max(1000),
});

const Form = ({ company, onSaved }: { company: Company; onSaved: () => void }) => {
  const notify = useToast();
  const form = useForm(schema, async (data) => {
    await api('/company', { method: 'PATCH', body: data });
    notify(t('Настройки предложений сохранены'));
    onSaved();
  });
  return (
    <form className="card" onSubmit={form.onSubmit} noValidate>
      {form.failure && (
        <p className="alert" role="alert">
          {form.failure}
        </p>
      )}
      <Field
        label={t('Срок действия предложения, дней')}
        name="quoteValidityDays"
        inputMode="numeric"
        defaultValue={String(company.quoteValidityDays)}
        error={form.errors.quoteValidityDays}
      />
      <TextArea
        label={t('Условия по умолчанию')}
        name="defaultTerms"
        maxLength={1000}
        defaultValue={company.defaultTerms ?? ''}
        error={form.errors.defaultTerms}
      />
      <p className="hint">
        {t(
          'Подставляются в новое предложение, их можно изменить перед выпуском. Выпущенные не меняются.',
        )}
      </p>
      <button className="primary" type="submit" disabled={form.pending}>
        {t('Сохранить')}
      </button>
    </form>
  );
};

export const QuoteSettingsPage = () => {
  const resource = useResource<{ company: Company }>('/company');
  return (
    <section>
      <h2>{t('Предложения')}</h2>
      <LoadState {...resource} />
      {resource.data && <Form company={resource.data.company} onSaved={resource.reload} />}
    </section>
  );
};
