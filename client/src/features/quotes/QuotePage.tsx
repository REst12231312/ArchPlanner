import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { LoadState, type PageInfo } from '../../components/states';
import { TextArea } from '../../components/TextArea';
import { useResource } from '../../components/useResource';
import { api, errorMessage } from '../../services/api';
import { formatMoney } from '../../shared/money';
import { useProfile } from '../auth/context';
import type { Product } from '../catalog/model';
import { Breakdown } from '../estimates/Breakdown';
import type { Estimate } from '../estimates/model';
import type { Customer } from '../customers/model';
import type { Project, ProjectDetails } from '../projects/model';
import type { Company } from '../settings/model';
import { pdfUrl, QuoteList, type Quote } from './QuoteList';

/** Всё, что изменилось после расчёта: менеджер должен увидеть это до выпуска документа. */
const Warnings = (props: { estimate: Estimate; roomVersion: number | undefined }) => {
  const item = props.estimate.items[0];
  const product = useResource<{ product: Product }>(`/products/${item?.product.productId ?? ''}`);
  const current = product.data?.product;
  const warnings = [
    props.roomVersion !== undefined &&
      props.roomVersion !== props.estimate.input.roomVersion &&
      'Комнату изменили после этой сметы.',
    current &&
      item &&
      current.priceMinor !== item.priceMinor &&
      `Цена в каталоге теперь ${formatMoney(current.priceMinor)}, в смете ${formatMoney(item.priceMinor)}.`,
    current && !current.active && 'Товар перемещён в архив.',
  ].filter(Boolean);

  if (warnings.length === 0) return null;
  return (
    <div className="alert" role="alert">
      {warnings.join(' ')} В предложение попадут данные сметы; чтобы взять новые, сохраните новую
      смету.
    </div>
  );
};

const Review = (props: {
  project: Project;
  estimate: Estimate;
  roomVersion: number | undefined;
  onCreated: () => void;
}) => {
  const { project, estimate } = props;
  const { role } = useProfile();
  const company = useResource<{ company: Company }>('/company');
  const customer = useResource<{ customer: Customer }>(`/customers/${project.customer.id}`);
  const [terms, setTerms] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Quote | null>(null);
  const [failure, setFailure] = useState('');
  const requisites = company.data?.company;
  const client = customer.data?.customer;
  const missing = requisites?.missingForQuote ?? [];

  const create = async () => {
    setBusy(true);
    setFailure('');
    try {
      const { quote } = await api<{ quote: Quote }>(`/projects/${project.id}/quotes`, {
        method: 'POST',
        body: { estimateId: estimate.id, terms },
      });
      setCreated(quote);
      props.onCreated();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card wide">
      <h2>Проверьте данные документа</h2>
      <Warnings estimate={estimate} roomVersion={props.roomVersion} />
      <LoadState {...company} />
      <LoadState {...customer} />
      {requisites && (
        <p>
          <strong>{requisites.name}</strong>
          <br />
          {[
            requisites.bin && `БИН/ИИН ${requisites.bin}`,
            requisites.address,
            requisites.phone,
            requisites.email,
          ]
            .filter(Boolean)
            .join(' · ')}
          {!requisites.logo && (
            <>
              <br />
              <span className="hint">Логотип не загружен.</span>
            </>
          )}
        </p>
      )}
      {missing.length > 0 && (
        <p className="alert" role="alert">
          Не заполнены реквизиты: {missing.join(', ')}.{' '}
          {role === 'owner' ? (
            <Link to="/settings">Заполнить</Link>
          ) : (
            'Попросите владельца заполнить их.'
          )}
        </p>
      )}
      {client && (
        <p>
          Клиент: <strong>{client.name}</strong>
          {[client.phone, client.email].filter(Boolean).map((v) => ` · ${v}`)}
          <br />
          Проект: {project.name} · смета № {estimate.version}
        </p>
      )}
      <Breakdown calculation={estimate} />
      <TextArea
        label="Условия (необязательно, попадут в PDF)"
        value={terms}
        maxLength={1000}
        disabled={busy || created !== null}
        onChange={(e) => setTerms(e.target.value)}
      />
      <p className="hint">Срок действия — 14 дней. После выпуска предложение не редактируется.</p>
      {failure && (
        <p className="alert" role="alert">
          {failure}
        </p>
      )}
      {created ? (
        <p role="status">
          Предложение {created.number} выпущено.{' '}
          <a className="action" href={pdfUrl(created.id)} download={`${created.number}.pdf`}>
            Скачать PDF
          </a>
        </p>
      ) : (
        <button
          className="primary"
          type="button"
          disabled={
            busy || !requisites || !client || missing.length > 0 || Boolean(project.archivedAt)
          }
          onClick={() => void create()}
        >
          {busy ? 'Создаём…' : 'Выпустить предложение'}
        </button>
      )}
    </section>
  );
};

export const QuotePage = () => {
  const { id = '' } = useParams();
  const [search] = useSearchParams();
  const projectId = encodeURIComponent(id);
  const project = useResource<ProjectDetails>(`/projects/${projectId}`);
  const estimates = useResource<{ items: Estimate[]; pageInfo: PageInfo }>(
    `/projects/${projectId}/estimates?limit=100`,
  );
  const [version, setVersion] = useState(0);
  const requested = search.get('estimate');
  // Без явного выбора берётся самая новая смета.
  const estimate = requested
    ? estimates.data?.items.find((e) => e.id === requested)
    : estimates.data?.items[0];

  return (
    <div className="page">
      <p>
        <Link to={`/projects/${id}`}>← К проекту</Link>
      </p>
      <h1>Коммерческое предложение</h1>
      <LoadState {...project} />
      <LoadState {...estimates} />
      {estimates.data && !estimate && (
        <p className="empty">
          Сначала сохраните смету. <Link to={`/projects/${id}/estimate`}>Перейти к смете</Link>
        </p>
      )}
      {project.data && estimate && (
        <Review
          key={estimate.id}
          project={project.data.project}
          estimate={estimate}
          roomVersion={project.data.rooms[0]?.version}
          onCreated={() => setVersion((n) => n + 1)}
        />
      )}
      {project.data && <QuoteList projectId={project.data.project.id} version={version} />}
    </div>
  );
};
