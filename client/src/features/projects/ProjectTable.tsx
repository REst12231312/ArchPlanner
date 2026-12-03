import { Link } from 'react-router';
import { STATUSES, type Project } from './model';

export const ProjectTable = ({ projects }: { projects: Project[] }) => (
  <table>
    <thead>
      <tr>
        <th>Проект</th>
        <th>Клиент</th>
        <th>Статус</th>
        <th>Ответственный</th>
        <th>Изменён</th>
      </tr>
    </thead>
    <tbody>
      {projects.map((p) => (
        <tr key={p.id}>
          <td>
            <Link to={`/projects/${p.id}`}>{p.name}</Link>
          </td>
          <td>{p.customer.name}</td>
          <td>{STATUSES[p.status]}</td>
          <td>{p.owner.fullName}</td>
          <td>{new Date(p.updatedAt).toLocaleDateString('ru-KZ')}</td>
        </tr>
      ))}
    </tbody>
  </table>
);
