import { locale, t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import { decimal } from '../estimates/model';
import { dateLabel, type QuoteDocument } from './model';

/** Лист предложения на экране и при печати. Все числа приходят с сервера. */
export const QuotePaper = ({ document }: { document: QuoteDocument }) => {
  const { company, customer, room } = document;
  const adjusted = document.discountMinor > 0 || document.extras.length > 0;
  return (
    <article className="paper" aria-label={t('Коммерческое предложение')}>
      <header>
        <strong>{company.name}</strong>
        <p>
          {[company.bin && t('БИН/ИИН {0}', company.bin), company.address]
            .filter(Boolean)
            .join(' · ')}
          <br />
          {[company.phone, company.email].filter(Boolean).join(' · ')}
        </p>
      </header>

      <h2>
        {t('Коммерческое предложение')} {document.number ?? t('(черновик)')}
      </h2>
      <p className="hint">
        {t('от {0}', dateLabel(document.issuedOn))}
        {document.revisionOf && ` · ${t('взамен № {0}', document.revisionOf)}`}
      </p>

      <div className="parties">
        <div>
          <h3>{t('Клиент')}</h3>
          <p>
            {customer.name}
            <br />
            {[customer.phone, customer.email].filter(Boolean).join(' · ')}
            <br />
            {t('Проект: {0}', document.projectName)}
          </p>
        </div>
        <div>
          <h3>{t('Помещение')}</h3>
          <p>
            {room.roomName}: {decimal(room.lengthM)} × {decimal(room.widthM)} ×{' '}
            {decimal(room.heightM)} {t('м')}
            <br />
            {t('Площадь пола: {0} м²', decimal(room.areaM2))}
            <br />
            {t(
              'Запас {0} % · с запасом {1} м²',
              decimal(room.wastePercent),
              decimal(room.areaWithWasteM2),
            )}
          </p>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>{t('Товар')}</th>
            <th>{t('Кол-во')}</th>
            <th>{t('Цена')}</th>
            <th>{t('Сумма')}</th>
          </tr>
        </thead>
        <tbody>
          {document.items.map((item) => (
            <tr key={`${item.name}-${item.sku}`}>
              <td>
                {item.name}
                {item.sku && <small>{t('Артикул: {0}', item.sku)}</small>}
              </td>
              <td>
                {decimal(item.quantity)} {item.unit === 'pack' ? t('уп.') : t('м²')}
              </td>
              <td>{formatMoney(item.priceMinor)}</td>
              <td>{formatMoney(item.lineTotalMinor)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="sums">
        {adjusted && (
          <div>
            <dt>{t('Материалы')}</dt>
            <dd>{formatMoney(document.subtotalMinor)}</dd>
          </div>
        )}
        {document.discountMinor > 0 && (
          <div>
            <dt>{t('Скидка {0} %', document.discountPercent.toLocaleString(locale))}</dt>
            <dd>−{formatMoney(document.discountMinor)}</dd>
          </div>
        )}
        {document.extras.map((extra, i) => (
          <div key={`${extra.label}-${i}`}>
            <dt>{extra.label}</dt>
            <dd>{formatMoney(extra.amountMinor)}</dd>
          </div>
        ))}
        <div className="grand">
          <dt>{t('Итого')}</dt>
          <dd>{formatMoney(document.totalMinor)}</dd>
        </div>
      </dl>

      <p className="hint">
        {t('Без учёта НДС и подрезки. Действительно до {0}.', dateLabel(document.validUntil))}
      </p>
      {document.terms && (
        <p className="terms">
          <strong>{t('Условия')}</strong>
          <br />
          {document.terms}
        </p>
      )}
      <p>{t('Менеджер: {0}', document.managerName)}</p>
    </article>
  );
};
