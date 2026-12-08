import { t } from '../../i18n';
import { Field } from '../../components/Field';
import { TextArea } from '../../components/TextArea';
import { useForm } from '../../components/useForm';
import { api } from '../../services/api';
import { customerFormSchema, type Customer } from './model';

export const CustomerForm = ({
  customer,
  onSaved,
}: {
  customer?: Customer;
  onSaved: (customer: Customer) => void;
}) => {
  const form = useForm(customerFormSchema, async (data) => {
    const result = await api<{ customer: Customer }>(
      customer ? `/customers/${customer.id}` : '/customers',
      { method: customer ? 'PATCH' : 'POST', body: data },
    );
    onSaved(result.customer);
  });

  return (
    <form className="card" onSubmit={form.onSubmit} noValidate>
      <h2>{customer ? t('Данные клиента') : t('Новый клиент')}</h2>
      {form.failure && (
        <p className="alert" role="alert">
          {form.failure}
        </p>
      )}
      <Field
        label={t('Имя или название')}
        name="name"
        defaultValue={customer?.name}
        error={form.errors.name}
      />
      <Field
        label={t('Телефон')}
        name="phone"
        type="tel"
        defaultValue={customer?.phone ?? ''}
        error={form.errors.phone}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        defaultValue={customer?.email ?? ''}
        error={form.errors.email}
      />
      <TextArea
        label={t('Заметка')}
        name="notes"
        defaultValue={customer?.notes ?? ''}
        error={form.errors.notes}
      />
      <button className="primary" type="submit" disabled={form.pending}>
        {form.pending ? t('Сохраняем…') : t('Сохранить')}
      </button>
    </form>
  );
};
