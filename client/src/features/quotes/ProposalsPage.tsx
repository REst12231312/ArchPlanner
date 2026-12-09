import { Download } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useDebounced } from '../../components/useDebounced';
import { useResource } from '../../components/useResource';
import { t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import { dateLabel, pdfUrl, type Quote } from './model';

export const ProposalsPage = () => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounced(search);
  const params = new URLSearchParams({ page: String(page), limit: '20' });
  if (query.trim()) params.set('query', query.trim());
  const list = useResource<{ items: Quote[]; pageInfo: PageInfo }>(`/quotes?${params}`);

  return (
    <div className="page">
      <h1>{t('Предложения')}</h1>
      <div className="filters">
        <input
          type="search"
          aria-label={t('Поиск предложения')}
          placeholder={t('Номер, проект или клиент')}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </div>
      <LoadState {...list} />
      {list.data?.items.length === 0 && (
        <p className="empty">
          {query ? (
            t('Ничего не найдено.')
          ) : (
            <>
              {t('Предложений пока нет. Они выпускаются из сметы проекта.')}{' '}
              <Link to="/projects">{t('К проектам')}</Link>
            </>
          )}
        </p>
      )}
      {list.data && list.data.items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>{t('Номер')}</th>
              <th>{t('Дата')}</th>
              <th>{t('Клиент')}</th>
              <th>{t('Проект')}</th>
              <th>{t('Итог')}</th>
              <th>{t('Действует до')}</th>
              <th>PDF</th>
            </tr>
          </thead>
          <tbody>
            {list.data.items.map((quote) => (
              <tr key={quote.id}>
                <td>
                  <Link to={`/quotes/${quote.id}`}>{quote.number}</Link>
                  {quote.revisionOf && (
                    <small className="block hint">{t('взамен № {0}', quote.revisionOf)}</small>
                  )}
                </td>
                <td>{dateLabel(quote.issuedOn)}</td>
                <td>{quote.customer.name}</td>
                <td>
                  <Link to={`/projects/${quote.projectId}`}>{quote.projectName}</Link>
                </td>
                <td>{formatMoney(quote.totalMinor)}</td>
                <td>{dateLabel(quote.validUntil)}</td>
                <td>
                  <a
                    href={pdfUrl(quote.id)}
                    download={`${quote.number}.pdf`}
                    aria-label={t('Скачать {0}', quote.number)}
                  >
                    <Download size={16} />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}
    </div>
  );
};
