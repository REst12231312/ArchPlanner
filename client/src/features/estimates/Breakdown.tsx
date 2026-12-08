import { t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import { decimal, type Calculation } from './model';

/** Как из размеров комнаты получается сумма — по шагам, чтобы менеджер мог объяснить покупателю. */
export const Breakdown = ({ calculation }: { calculation: Calculation }) => {
  const { input, items, totalMinor } = calculation;
  const item = items[0];
  if (!item) return null;
  const packs = item.unit === 'pack';

  const rows: [string, string][] = [
    [t('Товар'), [item.product.name, item.product.sku].filter(Boolean).join(' · ')],
    [
      t('Площадь пола'),
      t(
        '{0} × {1} м = {2} м²',
        decimal(input.lengthM),
        decimal(input.widthM),
        decimal(input.areaM2),
      ),
    ],
    [t('Запас'), `${decimal(input.wastePercent)} %${input.wasteOverridden ? t(' (изменён)') : ''}`],
    [t('Площадь с запасом'), t('{0} м²', decimal(input.areaWithWasteM2))],
    ...(packs
      ? ([
          [t('Площадь упаковки'), t('{0} м²', decimal(item.product.packAreaM2 ?? ''))],
          [t('Упаковок (округлено вверх)'), String(item.packCount)],
          [t('Фактическое покрытие'), t('{0} м²', decimal(input.coverageM2 ?? ''))],
        ] as [string, string][])
      : []),
    [packs ? t('Цена за упаковку') : t('Цена за м²'), formatMoney(item.priceMinor)],
  ];

  return (
    <>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="total">
        {t('Итого:')} <strong>{formatMoney(totalMinor)}</strong>
      </p>
      <p className="hint">{t('Без НДС, скидок, доставки, монтажа и учёта подрезки.')}</p>
    </>
  );
};
