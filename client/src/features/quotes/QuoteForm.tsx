import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Field } from '../../components/Field';
import { TextArea } from '../../components/TextArea';
import { useToast } from '../../components/toast';
import { t } from '../../i18n';
import { api, errorMessage } from '../../services/api';
import { moneyInput } from '../../shared/money';
import { useProfile } from '../auth/context';
import { parseWaste as parsePercent } from '../estimates/model';
import type { Estimate } from '../estimates/model';
import { MAX_EXTRAS, parseExtras, type ExtraRow, type Quote } from './model';
import { QuotePaper } from './QuotePaper';
import { useQuotePreview, type QuoteRequest } from './useQuotePreview';
import { Warnings } from './Warnings';

const initialRows = (quote: Quote | undefined): ExtraRow[] =>
  (quote?.extras ?? []).map((e, key) => ({
    key,
    label: e.label,
    amount: moneyInput(e.amountMinor),
  }));

export const QuoteForm = (props: {
  projectId: string;
  estimate: Estimate;
  roomVersion: number | undefined;
  /** Предложение, на основе которого делается новая версия. */
  previous: Quote | undefined;
  defaultTerms: string;
}) => {
  const { projectId, estimate, previous } = props;
  const { role } = useProfile();
  const navigate = useNavigate();
  const notify = useToast();
  const canDiscount = role !== 'manager';
  const [discount, setDiscount] = useState(() =>
    canDiscount && previous?.discountPercent ? String(previous.discountPercent) : '',
  );
  const [rows, setRows] = useState(() => initialRows(previous));
  const [terms, setTerms] = useState(previous ? (previous.terms ?? '') : props.defaultTerms);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  const percent = discount.trim() === '' ? 0 : parsePercent(discount);
  const { extras, errors } = parseExtras(rows);
  const valid = percent !== null && Object.keys(errors).length === 0;
  const request: QuoteRequest | null = valid
    ? {
        estimateId: estimate.id,
        terms,
        discountPercent: percent,
        extras,
        ...(previous && { revisionOfId: previous.id }),
      }
    : null;
  const { preview, error, current } = useQuotePreview(projectId, request);
  const missing = preview?.missing ?? [];

  const edit = (key: number, patch: Partial<ExtraRow>) =>
    setRows(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const issue = async () => {
    if (!request) return;
    setBusy(true);
    setFailure('');
    try {
      const { quote } = await api<{ quote: Quote }>(`/projects/${projectId}/quotes`, {
        method: 'POST',
        body: request,
      });
      notify(t('Предложение {0} выпущено', quote.number));
      await navigate(`/quotes/${quote.id}`);
    } catch (e) {
      setFailure(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <div className="quote-layout">
      <section className="panel quote-form">
        {previous && (
          <p className="note">
            {t('Новая версия взамен {0}. Прежнее предложение не изменится.', previous.number)}
          </p>
        )}
        <Warnings estimate={estimate} roomVersion={props.roomVersion} />

        {canDiscount ? (
          <Field
            label={t('Скидка на материалы, %')}
            inputMode="decimal"
            placeholder="0"
            value={discount}
            error={percent === null ? t('Число от 0 до 50') : undefined}
            onChange={(e) => setDiscount(e.target.value)}
          />
        ) : (
          <p className="hint">{t('Скидку может дать владелец или администратор.')}</p>
        )}

        <h2>{t('Дополнительные расходы')}</h2>
        {rows.map((row, index) => (
          <div className="extra" key={row.key}>
            <input
              aria-label={t('Название расхода {0}', index + 1)}
              placeholder={t('Доставка, монтаж…')}
              maxLength={100}
              value={row.label}
              aria-invalid={errors[row.key] === 'label'}
              onChange={(e) => edit(row.key, { label: e.target.value })}
            />
            <input
              aria-label={t('Сумма расхода {0}, ₸', index + 1)}
              placeholder="₸"
              inputMode="decimal"
              value={row.amount}
              aria-invalid={errors[row.key] === 'amount'}
              onChange={(e) => edit(row.key, { amount: e.target.value })}
            />
            <button
              type="button"
              aria-label={t('Удалить расход {0}', index + 1)}
              onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        {Object.keys(errors).length > 0 && (
          <p className="error" role="alert">
            {t('Заполните название и сумму больше нуля или удалите строку.')}
          </p>
        )}
        {rows.length < MAX_EXTRAS && (
          <p>
            <button
              type="button"
              onClick={() =>
                setRows([
                  ...rows,
                  { key: Math.max(-1, ...rows.map((r) => r.key)) + 1, label: '', amount: '' },
                ])
              }
            >
              <Plus size={16} aria-hidden="true" />
              {t('Добавить расход')}
            </button>
          </p>
        )}

        <TextArea
          label={t('Условия (необязательно, попадут в PDF)')}
          value={terms}
          maxLength={1000}
          onChange={(e) => setTerms(e.target.value)}
        />
        <p className="hint">
          {t('Срок действия — 14 дней. После выпуска предложение не редактируется.')}
        </p>
        {missing.length > 0 && (
          <p className="alert" role="alert">
            {t('Не заполнены реквизиты: {0}.', missing.join(', '))}{' '}
            {role === 'owner' ? (
              <Link to="/settings">{t('Заполнить')}</Link>
            ) : (
              t('Попросите владельца заполнить их.')
            )}
          </p>
        )}
        {(failure || error) && (
          <p className="alert" role="alert">
            {failure || error}
          </p>
        )}
        <button
          className="primary"
          type="button"
          disabled={busy || !current || missing.length > 0}
          onClick={() => void issue()}
        >
          {busy ? t('Создаём…') : t('Выпустить предложение')}
        </button>
      </section>

      <section aria-label={t('Предпросмотр')} className={current ? undefined : 'stale'}>
        {preview ? <QuotePaper document={preview.document} /> : <p role="status">…</p>}
      </section>
    </div>
  );
};
