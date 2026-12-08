import { locale, t } from '../../i18n';
import { useState } from 'react';
import { Link } from 'react-router';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useResource } from '../../components/useResource';
import { formatMoney } from '../../shared/money';
import { Breakdown } from './Breakdown';
import type { Estimate } from './model';

/** Сохранённые сметы неизменяемы: показываются из снимков. */
export const EstimateHistory = ({ projectId, version }: { projectId: string; version: number }) => {
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState('');
  // version меняет путь запроса, поэтому после сохранения список перечитывается.
  const list = useResource<{ items: Estimate[]; pageInfo: PageInfo }>(
    `/projects/${projectId}/estimates?limit=10&page=${page}&v=${version}`,
  );

  return (
    <section>
      <h2>{t('Сохранённые сметы')}</h2>
      <LoadState {...list} />
      {list.data?.items.length === 0 && <p className="empty">{t('Смет пока нет.')}</p>}
      {list.data?.items.map((estimate) => {
        const open = openId === estimate.id;
        return (
          <div key={estimate.id} className="estimate">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenId(open ? '' : estimate.id)}
            >
              № {estimate.version} · {estimate.input.roomName} ·{' '}
              {new Date(estimate.createdAt).toLocaleString(locale)} · {estimate.createdByName} ·{' '}
              <strong>{formatMoney(estimate.totalMinor)}</strong>
            </button>
            {open && (
              <>
                <Breakdown calculation={estimate} />
                <p>
                  <Link to={`/projects/${projectId}/quote?estimate=${estimate.id}`}>
                    {t('Создать предложение по этой смете')}
                  </Link>
                </p>
              </>
            )}
          </div>
        );
      })}
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}
    </section>
  );
};
