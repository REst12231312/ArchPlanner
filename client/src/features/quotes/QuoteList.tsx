import { useState } from 'react';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useResource } from '../../components/useResource';
import { formatMoney } from '../../shared/money';

export interface Quote {
  id: string;
  number: string;
  issuedOn: string;
  validUntil: string;
  createdByName: string;
  totalMinor: number;
}

const date = (iso: string) => iso.split('-').reverse().join('.');

export const pdfUrl = (id: string) => `/api/v1/quotes/${id}/pdf`;

export const QuoteList = ({ projectId, version }: { projectId: string; version: number }) => {
  const [page, setPage] = useState(1);
  const list = useResource<{ items: Quote[]; pageInfo: PageInfo }>(
    `/projects/${projectId}/quotes?limit=10&page=${page}&v=${version}`,
  );

  return (
    <section>
      <h2>Коммерческие предложения</h2>
      <LoadState {...list} />
      {list.data?.items.length === 0 && <p className="empty">Предложений пока нет.</p>}
      {list.data && list.data.items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Номер</th>
              <th>Дата</th>
              <th>Действует до</th>
              <th>Выпустил</th>
              <th>Итог</th>
              <th>PDF</th>
            </tr>
          </thead>
          <tbody>
            {list.data.items.map((quote) => (
              <tr key={quote.id}>
                <td>{quote.number}</td>
                <td>{date(quote.issuedOn)}</td>
                <td>{date(quote.validUntil)}</td>
                <td>{quote.createdByName}</td>
                <td>{formatMoney(quote.totalMinor)}</td>
                <td>
                  <a href={pdfUrl(quote.id)} download={`${quote.number}.pdf`}>
                    Скачать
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
