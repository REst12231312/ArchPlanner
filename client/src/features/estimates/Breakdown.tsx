import { formatMoney } from '../../shared/money';
import { decimal, type Calculation } from './model';

/** Как из размеров комнаты получается сумма — по шагам, чтобы менеджер мог объяснить покупателю. */
export const Breakdown = ({ calculation }: { calculation: Calculation }) => {
  const { input, items, totalMinor } = calculation;
  const item = items[0];
  if (!item) return null;
  const packs = item.unit === 'pack';

  const rows: [string, string][] = [
    ['Товар', [item.product.name, item.product.sku].filter(Boolean).join(' · ')],
    [
      'Площадь пола',
      `${decimal(input.lengthM)} × ${decimal(input.widthM)} м = ${decimal(input.areaM2)} м²`,
    ],
    ['Запас', `${decimal(input.wastePercent)} %${input.wasteOverridden ? ' (изменён)' : ''}`],
    ['Площадь с запасом', `${decimal(input.areaWithWasteM2)} м²`],
    ...(packs
      ? ([
          ['Площадь упаковки', `${decimal(item.product.packAreaM2 ?? '')} м²`],
          ['Упаковок (округлено вверх)', String(item.packCount)],
          ['Фактическое покрытие', `${decimal(input.coverageM2 ?? '')} м²`],
        ] as [string, string][])
      : []),
    [packs ? 'Цена за упаковку' : 'Цена за м²', formatMoney(item.priceMinor)],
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
        Итого: <strong>{formatMoney(totalMinor)}</strong>
      </p>
      <p className="hint">Без НДС, скидок, доставки, монтажа и учёта подрезки.</p>
    </>
  );
};
