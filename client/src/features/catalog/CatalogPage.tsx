import { t } from '../../i18n';
import { useState } from 'react';
import { Link } from 'react-router';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useDebounced } from '../../components/useDebounced';
import { useResource } from '../../components/useResource';
import { canManageCatalog } from '../../shared/roles';
import { useProfile } from '../auth/context';
import { CATEGORIES, priceLabel, SALE_UNITS, type Product } from './model';

export const CatalogPage = () => {
  const { role } = useProfile();
  const [filters, setFilters] = useState({
    query: '',
    status: 'active',
    category: '',
    saleUnit: '',
  });
  const [page, setPage] = useState(1);
  const query = useDebounced(filters.query);

  const params = new URLSearchParams({ page: String(page), limit: '24', status: filters.status });
  if (query.trim()) params.set('query', query.trim());
  if (filters.category) params.set('category', filters.category);
  if (filters.saleUnit) params.set('saleUnit', filters.saleUnit);
  const list = useResource<{ items: Product[]; pageInfo: PageInfo }>(`/products?${params}`);

  const filter = (patch: Partial<typeof filters>) => {
    setFilters({ ...filters, ...patch });
    setPage(1);
  };
  const filtered = Boolean(query || filters.category || filters.saleUnit);

  return (
    <div className="page">
      <div className="heading">
        <h1>{t('Каталог')}</h1>
        {canManageCatalog(role) && <Link to="/catalog/new">{t('Добавить товар')}</Link>}
      </div>
      <div className="filters">
        <input
          type="search"
          aria-label={t('Поиск товара')}
          placeholder={t('Название, бренд или SKU')}
          value={filters.query}
          onChange={(e) => filter({ query: e.target.value })}
        />
        <select
          aria-label={t('Статус')}
          value={filters.status}
          onChange={(e) => filter({ status: e.target.value })}
        >
          <option value="active">{t('Активные')}</option>
          <option value="archived">{t('Архивные')}</option>
          <option value="all">{t('Все')}</option>
        </select>
        <select
          aria-label={t('Категория')}
          value={filters.category}
          onChange={(e) => filter({ category: e.target.value })}
        >
          <option value="">{t('Все категории')}</option>
          {Object.entries(CATEGORIES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label={t('Единица продажи')}
          value={filters.saleUnit}
          onChange={(e) => filter({ saleUnit: e.target.value })}
        >
          <option value="">{t('Любая продажа')}</option>
          {Object.entries(SALE_UNITS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <LoadState {...list} />
      {list.data?.items.length === 0 && (
        <p className="empty">{filtered ? t('Ничего не найдено.') : t('Товаров пока нет.')}</p>
      )}
      <ul className="grid cards">
        {list.data?.items.map((product) => (
          <li key={product.id}>
            <Link to={`/catalog/${product.id}`} className="product">
              {product.image || product.texture ? (
                <img src={(product.image ?? product.texture)!.thumbUrl} alt="" loading="lazy" />
              ) : (
                <span className="noimage">{t('Нет фото')}</span>
              )}
              <strong>{product.name}</strong>
              <span className="hint">
                {[product.brand, product.sku].filter(Boolean).join(' · ')}
              </span>
              <span>{priceLabel(product)}</span>
              {!product.active && <span className="badge">{t('В архиве')}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}
    </div>
  );
};
