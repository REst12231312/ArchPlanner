import { Link } from 'react-router';
import { locale, t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import { AVAILABILITY, CATEGORIES, characteristics, priceLabel, type Product } from './model';

export const AvailabilityBadge = ({ value }: { value: Product['availability'] }) => (
  <span className={`badge ${value}`}>{AVAILABILITY[value]}</span>
);

/** Цена квадратного метра — главное число: по ней сравнивают товары с разной упаковкой. */
export const PricePerMeter = ({ product }: { product: Product }) => (
  <p className="amount">
    {product.saleUnit === 'pack' && '≈ '}
    {formatMoney(Math.round(product.pricePerM2Minor / 100) * 100, locale)}
    <small>{t('за м²')}</small>
  </p>
);

export const ProductCard = ({ product }: { product: Product }) => {
  const surface = product.texture ?? product.image;
  const photo = product.texture && product.image ? product.image : null;
  return (
    <li className="covering-card">
      <div className="surface">
        {surface ? (
          <img src={surface.url} alt="" loading="lazy" />
        ) : (
          <span className="swatch" aria-hidden="true" />
        )}
        {/* Фото товара появляется при наведении поверх фактуры. */}
        {photo && <img className="photo" src={photo.thumbUrl} alt="" loading="lazy" />}
        <AvailabilityBadge value={product.availability} />
      </div>
      <div className="body">
        <p className="brand-line">{product.brand ?? CATEGORIES[product.category]}</p>
        <h3>
          <Link to={`/catalog/${product.id}`} className="stretched">
            {product.name}
          </Link>
        </h3>
        <p className="hint">{product.sku ?? ''}</p>
        <PricePerMeter product={product} />
        {product.saleUnit === 'pack' && <p className="hint">{priceLabel(product)}</p>}
        <ul className="specs">
          {characteristics(product).map(([label, value]) => (
            <li key={label} title={label}>
              {value}
            </li>
          ))}
        </ul>
        {!product.active && <span className="badge">{t('В архиве')}</span>}
      </div>
    </li>
  );
};
