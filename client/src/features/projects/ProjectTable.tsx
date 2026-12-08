import { Link } from 'react-router';
import { locale, t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import type { ProjectListItem } from './model';
import { ProjectButtons, StatusBadge } from './ProjectCard';
import type { ProjectActions } from './useProjectActions';

export const ProjectTable = (props: { projects: ProjectListItem[]; actions?: ProjectActions }) => (
  <table>
    <thead>
      <tr>
        <th>{t('Проект')}</th>
        <th>{t('Клиент')}</th>
        <th>{t('Статус')}</th>
        <th>{t('Покрытие')}</th>
        <th>{t('Сумма')}</th>
        <th>{t('Ответственный')}</th>
        <th>{t('Изменён')}</th>
        {props.actions && <th>{t('Действия')}</th>}
      </tr>
    </thead>
    <tbody>
      {props.projects.map((p) => (
        <tr key={p.id}>
          <td>
            <Link to={`/projects/${p.id}`}>{p.name}</Link>
          </td>
          <td>{p.customer.name}</td>
          <td>
            <StatusBadge status={p.status} />
          </td>
          <td>{p.summary.material?.name ?? '—'}</td>
          <td>{p.summary.amountMinor === null ? '—' : formatMoney(p.summary.amountMinor)}</td>
          <td>{p.owner.fullName}</td>
          <td>{new Date(p.updatedAt).toLocaleDateString(locale)}</td>
          {props.actions && (
            <td>
              <ProjectButtons project={p} actions={props.actions} />
            </td>
          )}
        </tr>
      ))}
    </tbody>
  </table>
);
