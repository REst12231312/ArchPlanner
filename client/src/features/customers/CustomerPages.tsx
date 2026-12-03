import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useDebounced } from '../../components/useDebounced';
import { useResource } from '../../components/useResource';
import { api, errorMessage } from '../../services/api';
import type { Project } from '../projects/model';
import { NewProjectForm } from '../projects/NewProjectForm';
import { ProjectTable } from '../projects/ProjectTable';
import { CustomerForm } from './CustomerForm';
import type { Customer } from './model';

export const CustomersPage = () => {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('active');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const query = useDebounced(search);

  const params = new URLSearchParams({ page: String(page), limit: '20', status });
  if (query.trim()) params.set('query', query.trim());
  const list = useResource<{ items: Customer[]; pageInfo: PageInfo }>(`/customers?${params}`);

  return (
    <div className="page">
      <h1>Клиенты</h1>
      <div className="filters">
        <input
          type="search"
          aria-label="Поиск клиента"
          placeholder="Имя, телефон или email"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Статус"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="active">Активные</option>
          <option value="archived">Архивные</option>
          <option value="all">Все</option>
        </select>
      </div>

      <LoadState {...list} />
      {list.data?.items.length === 0 && (
        <p className="empty">{query ? 'Никого не найдено.' : 'Клиентов пока нет.'}</p>
      )}
      {list.data && list.data.items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Клиент</th>
              <th>Телефон</th>
              <th>Email</th>
            </tr>
          </thead>
          <tbody>
            {list.data.items.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link to={`/customers/${c.id}`}>{c.name}</Link>{' '}
                  {c.archivedAt && <span className="badge">В архиве</span>}
                </td>
                <td>{c.phone ?? '—'}</td>
                <td>{c.email ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}

      <p className="success" role="status">
        {notice}
      </p>
      <CustomerForm
        onSaved={(c) => {
          setNotice(`Клиент ${c.name} добавлен`);
          list.reload();
        }}
      />
    </div>
  );
};

const CustomerProjects = ({ customer }: { customer: Customer }) => {
  const list = useResource<{ items: Project[]; pageInfo: PageInfo }>(
    `/projects?customerId=${customer.id}&limit=100`,
  );
  return (
    <section>
      <h2>Проекты клиента</h2>
      <LoadState {...list} />
      {list.data?.items.length === 0 && <p className="empty">Проектов пока нет.</p>}
      {list.data && list.data.items.length > 0 && <ProjectTable projects={list.data.items} />}
      {!customer.archivedAt && <NewProjectForm customerId={customer.id} />}
    </section>
  );
};

export const CustomerPage = () => {
  const { id = '' } = useParams();
  const resource = useResource<{ customer: Customer }>(`/customers/${encodeURIComponent(id)}`);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const customer = resource.data?.customer;

  const archive = async (archived: boolean) => {
    setBusy(true);
    setFailure('');
    try {
      await api(`/customers/${id}`, { method: 'PATCH', body: { archived } });
      setNotice(archived ? 'Клиент перемещён в архив' : 'Клиент восстановлен');
      resource.reload();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <p>
        <Link to="/customers">← Клиенты</Link>
      </p>
      <LoadState {...resource} />
      {customer && (
        <>
          <h1>
            {customer.name} {customer.archivedAt && <span className="badge">В архиве</span>}
          </h1>
          <p className="success" role="status">
            {notice}
          </p>
          {failure && (
            <p className="alert" role="alert">
              {failure}
            </p>
          )}
          <p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void archive(!customer.archivedAt)}
            >
              {customer.archivedAt ? 'Восстановить' : 'В архив'}
            </button>
          </p>
          <CustomerForm
            key={customer.updatedAt}
            customer={customer}
            onSaved={() => {
              setNotice('Изменения сохранены');
              resource.reload();
            }}
          />
          <CustomerProjects customer={customer} />
        </>
      )}
    </div>
  );
};
