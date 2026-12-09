import { useState } from 'react';
import { Link } from 'react-router';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useDebounced } from '../../components/useDebounced';
import { useResource } from '../../components/useResource';
import { locale, t } from '../../i18n';
import { formatMoney } from '../../shared/money';
import { CATEGORIES, priceLabel, type Product } from '../catalog/model';

/** Для упаковочного товара — ориентировочная цена квадратного метра, только для показа. */
const perMeter = (product: Product) =>
  product.saleUnit === 'pack' && product.packAreaM2
    ? t('≈ {0} за м²', formatMoney(Math.round(product.priceMinor / product.packAreaM2 / 100) * 100))
    : null;

export const CoveringList = (props: {
  selectedId: string | null;
  disabled: boolean;
  onSelect: (productId: string | null) => void;
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounced(search);
  const params = new URLSearchParams({ page: String(page), limit: '20' });
  if (query.trim()) params.set('query', query.trim());
  if (category) params.set('category', category);
  const list = useResource<{ items: Product[]; pageInfo: PageInfo }>(`/products?${params}`);

  return (
    <aside className="studio-left" aria-label={t('Каталог покрытий')}>
      <h2>{t('Покрытия')}</h2>
      <input
        type="search"
        aria-label={t('Поиск покрытия')}
        placeholder={t('Название, бренд, SKU')}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      <div className="chips" role="group" aria-label={t('Категория')}>
        {[['', t('Все')], ...Object.entries(CATEGORIES)].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={category === value}
            onClick={() => {
              setCategory(value ?? '');
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <LoadState {...list} />
      {list.data?.items.length === 0 && (
        <p className="hint">
          {query || category ? (
            t('Ничего не найдено.')
          ) : (
            <Link to="/catalog">{t('В каталоге пока нет товаров')}</Link>
          )}
        </p>
      )}
      <ul className="swatches">
        {list.data?.items.map((product) => {
          const picture = product.texture ?? product.image;
          return (
            <li key={product.id}>
              <button
                type="button"
                className="material"
                aria-pressed={product.id === props.selectedId}
                disabled={props.disabled}
                onClick={() => props.onSelect(product.id)}
              >
                {picture ? (
                  <img src={picture.thumbUrl} alt="" loading="lazy" />
                ) : (
                  <span className="swatch" />
                )}
                <span className="material-text">
                  <strong>{product.name}</strong>
                  {product.availability === 'on_order' && (
                    <span className="badge on_order self-start">{t('Под заказ')}</span>
                  )}
                  {product.sku && <small>{product.sku}</small>}
                  <span>{priceLabel(product)}</span>
                  <small>
                    {[
                      perMeter(product),
                      product.packAreaM2 &&
                        t('упаковка {0} м²', product.packAreaM2.toLocaleString(locale)),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {props.selectedId && (
        <button type="button" disabled={props.disabled} onClick={() => props.onSelect(null)}>
          {t('Убрать покрытие с пола')}
        </button>
      )}
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}
    </aside>
  );
};
