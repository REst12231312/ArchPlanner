import { t } from '../i18n';
import { Link } from 'react-router';
import type { PageInfo } from '../components/states';
import { useResource } from '../components/useResource';
import { useProfile } from '../features/auth/context';
import type { Company } from '../features/settings/model';
import { canManageCatalog } from '../shared/roles';

type List = { pageInfo: PageInfo };

/** Первые шаги нового магазина. Исчезает, когда всё сделано. */
export const Onboarding = () => {
  const { role } = useProfile();
  const company = useResource<{ company: Company }>('/company');
  const products = useResource<List>('/products?limit=1&status=all');
  const customers = useResource<List>('/customers?limit=1&status=all');
  const projects = useResource<List>('/projects?limit=1');

  if (!company.data || !products.data || !customers.data || !projects.data) return null;

  const steps = [
    ...(role === 'owner'
      ? [
          {
            to: '/settings',
            text: t('Заполнить реквизиты для PDF'),
            done: company.data.company.missingForQuote.length === 0,
          },
        ]
      : []),
    ...(canManageCatalog(role)
      ? [{ to: '/catalog', text: t('Добавить товары'), done: products.data.pageInfo.total > 0 }]
      : []),
    { to: '/customers', text: t('Добавить клиента'), done: customers.data.pageInfo.total > 0 },
    { to: '/projects', text: t('Создать проект'), done: projects.data.pageInfo.total > 0 },
  ];
  if (steps.every((step) => step.done)) return null;

  return (
    <section className="empty onboarding">
      <h2>{t('С чего начать')}</h2>
      <ol>
        {steps.map((step) => (
          <li key={step.to}>
            {step.done ? <s>{step.text}</s> : <Link to={step.to}>{step.text}</Link>}
            {step.done && t(' — готово')}
          </li>
        ))}
      </ol>
    </section>
  );
};
