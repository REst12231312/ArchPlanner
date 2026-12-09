import { useResource } from '../../components/useResource';
import { t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import type { Product } from '../catalog/model';
import type { Estimate } from '../estimates/model';

/** Всё, что изменилось после расчёта: менеджер должен увидеть это до выпуска документа. */
export const Warnings = (props: { estimate: Estimate; roomVersion: number | undefined }) => {
  const item = props.estimate.items[0];
  const product = useResource<{ product: Product }>(`/products/${item?.product.productId ?? ''}`);
  const current = product.data?.product;
  const warnings = [
    props.roomVersion !== undefined &&
      props.roomVersion !== props.estimate.input.roomVersion &&
      t('Комнату изменили после этой сметы.'),
    current &&
      item &&
      current.priceMinor !== item.priceMinor &&
      t(
        'Цена в каталоге теперь {0}, в смете {1}.',
        formatMoney(current.priceMinor),
        formatMoney(item.priceMinor),
      ),
    current && !current.active && t('Товар перемещён в архив.'),
  ].filter(Boolean);

  if (warnings.length === 0) return null;
  return (
    <div className="alert" role="alert">
      {warnings.join(' ')}{' '}
      {t('В предложение попадут данные сметы; чтобы взять новые, сохраните новую смету.')}
    </div>
  );
};
