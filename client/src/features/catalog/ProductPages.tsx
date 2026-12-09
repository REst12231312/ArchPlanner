import { locale, t } from '../../i18n';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { LoadState } from '../../components/states';
import { useResource } from '../../components/useResource';
import { api, errorMessage } from '../../services/api';
import { canManageCatalog } from '../../shared/roles';
import { useProfile } from '../auth/context';
import { CATEGORIES, priceLabel, type Product } from './model';
import { AvailabilityBadge, PricePerMeter } from './ProductCard';
import { ProductForm } from './ProductForm';

const Back = () => (
  <p>
    <Link to="/catalog">{t('← Каталог')}</Link>
  </p>
);

export const NewProductPage = () => {
  const { role } = useProfile();
  const navigate = useNavigate();
  if (!canManageCatalog(role)) return <Navigate to="/catalog" replace />;
  return (
    <div className="page">
      <Back />
      <h1>{t('Новый товар')}</h1>
      <ProductForm
        onSaved={(p) => void navigate(`/catalog/${p.id}`, { state: { notice: t('Товар создан') } })}
      />
    </div>
  );
};

/** Крупная фактура, фото и главное о товаре — это показывают покупателю. */
const Showcase = ({ product }: { product: Product }) => {
  const rows: [string, string | null][] = [
    [t('Производитель'), product.brand],
    [t('Категория'), CATEGORIES[product.category]],
    ['SKU', product.sku],
    [t('Цена'), priceLabel(product)],
    [t('Толщина, мм'), product.thicknessMm?.toLocaleString(locale) ?? null],
    [t('Класс износостойкости'), product.wearClass],
    [t('Площадь упаковки, м²'), product.packAreaM2?.toLocaleString(locale) ?? null],
    [t('Запас по умолчанию'), `${product.defaultWastePercent} %`],
    [t('Описание'), product.description],
  ];
  const main = product.texture ?? product.image;
  return (
    <section className="showcase">
      {main ? (
        <img
          className="hero-surface"
          src={main.url}
          alt={product.texture ? t('Фактура товара') : t('Фотография товара')}
        />
      ) : (
        <span className="hero-surface swatch" aria-hidden="true" />
      )}
      {product.texture && product.image && (
        <img className="hero-photo" src={product.image.url} alt={t('Фотография товара')} />
      )}
      <div className="panel">
        <PricePerMeter product={product} />
        <AvailabilityBadge value={product.availability} />
        <dl>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value ?? '—'}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
};

export const ProductPage = () => {
  const { id = '' } = useParams();
  const { role } = useProfile();
  const location = useLocation();
  const resource = useResource<{ product: Product }>(`/products/${encodeURIComponent(id)}`);
  const [notice, setNotice] = useState(
    (location.state as { notice?: string } | null)?.notice ?? '',
  );
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const product = resource.data?.product;

  const toggle = async (active: boolean) => {
    setBusy(true);
    setFailure('');
    try {
      await api(`/products/${id}`, { method: 'PATCH', body: { active } });
      setNotice(active ? t('Товар восстановлен') : t('Товар перемещён в архив'));
      resource.reload();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <Back />
      <LoadState {...resource} />
      {product && (
        <>
          <h1>
            {product.name} {!product.active && <span className="badge">{t('В архиве')}</span>}
          </h1>
          <p className="success" role="status">
            {notice}
          </p>
          {failure && (
            <p className="alert" role="alert">
              {failure}
            </p>
          )}
          <div className={canManageCatalog(role) ? 'product-layout' : undefined}>
            <Showcase product={product} />
            {canManageCatalog(role) && (
              <div>
                <p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void toggle(!product.active)}
                  >
                    {product.active ? t('В архив') : t('Восстановить')}
                  </button>
                </p>
                <ProductForm
                  key={product.updatedAt}
                  product={product}
                  onSaved={() => {
                    setNotice(t('Изменения сохранены'));
                    resource.reload();
                  }}
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
