import { t } from '../../i18n';
import { useState } from 'react';
import { Link } from 'react-router';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useResource } from '../../components/useResource';
import { formatMoney } from '../../shared/money';
import { dateLabel as date, pdfUrl, type Quote } from './model';

export const QuoteList = ({ projectId, version }: { projectId: string; version: number }) => {
  const [page, setPage] = useState(1);
  const list = useResource<{ items: Quote[]; pageInfo: PageInfo }>(
    `/projects/${projectId}/quotes?limit=10&page=${page}&v=${version}`,
  );

  return (
    <section>
      <h2>{t('Коммерческие предложения')}</h2>
      <LoadState {...list} />
      {list.data?.items.length === 0 && <p className="empty">{t('Предложений пока нет.')}</p>}
      {list.data && list.data.items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>{t('Номер')}</th>
              <th>{t('Дата')}</th>
              <th>{t('Действует до')}</th>
              <th>{t('Выпустил')}</th>
              <th>{t('Итог')}</th>
              <th>PDF</th>
            </tr>
          </thead>
          <tbody>
            {list.data.items.map((quote) => (
              <tr key={quote.id}>
                <td>
                  <Link to={`/quotes/${quote.id}`}>{quote.number}</Link>
                </td>
                <td>{date(quote.issuedOn)}</td>
                <td>{date(quote.validUntil)}</td>
                <td>{quote.createdByName}</td>
                <td>{formatMoney(quote.totalMinor)}</td>
                <td>
                  <a href={pdfUrl(quote.id)} download={`${quote.number}.pdf`}>
                    {t('Скачать')}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}
    </section>
  );
};
