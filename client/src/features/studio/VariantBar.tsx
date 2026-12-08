import { X } from 'lucide-react';
import { t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import type { Product } from '../catalog/model';
import { usePreview } from '../estimates/usePreview';
import { MAX_VARIANTS } from './variants';

interface RoomRef {
  projectId: string;
  roomId: string;
  /** null — комната ещё не сохранена, суммы считать рано. */
  version: number | null;
}

/** Стоимость этой комнаты с этим покрытием — считает сервер, тем же кодом, что и смету. */
const VariantPrice = ({ room, product }: { room: RoomRef; product: Product }) => {
  const preview = usePreview(
    room.projectId,
    room.version !== null && product.active
      ? { roomId: room.roomId, productId: product.id, roomVersion: room.version }
      : null,
  );
  if (!product.active) return <small>{t('В архиве')}</small>;
  if (preview.error) return <small>{t('Не посчитано')}</small>;
  return <strong>{preview.data ? formatMoney(preview.data.totalMinor) : '…'}</strong>;
};

export const VariantBar = (props: {
  room: RoomRef;
  ids: string[];
  products: Record<string, Product>;
  selectedId: string | null;
  disabled: boolean;
  removable: boolean;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}) => (
  <section className="variants" aria-label={t('Варианты для сравнения')}>
    {props.ids.length === 0 && (
      <p className="hint">
        {t('Выбирайте покрытия в каталоге — они соберутся здесь для сравнения с клиентом.')}
      </p>
    )}
    <ul>
      {props.ids.map((id) => {
        const product = props.products[id];
        const picture = product?.texture ?? product?.image;
        return (
          <li key={id} className={id === props.selectedId ? 'selected' : undefined}>
            <button
              type="button"
              className="variant"
              aria-pressed={id === props.selectedId}
              disabled={props.disabled || !product}
              onClick={() => props.onSelect(id)}
            >
              {picture ? <img src={picture.thumbUrl} alt="" /> : <span className="swatch" />}
              <span>
                <span className="name">{product?.name ?? '…'}</span>
                {product && <VariantPrice room={props.room} product={product} />}
              </span>
            </button>
            {props.removable && (
              <button
                type="button"
                className="remove"
                aria-label={t('Убрать из вариантов: {0}', product?.name ?? '')}
                disabled={props.disabled}
                onClick={() => props.onRemove(id)}
              >
                <X size={14} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
    {props.ids.length >= MAX_VARIANTS && props.removable && (
      <p className="hint">{t('В списке максимум вариантов: уберите лишний, чтобы добавить.')}</p>
    )}
  </section>
);
