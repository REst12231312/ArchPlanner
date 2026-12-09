import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useDebounced } from '../../components/useDebounced';
import { useResource } from '../../components/useResource';
import { t } from '../../i18n';
import { canManageCatalog } from '../../shared/roles';
import { useProfile } from '../auth/context';
import { AVAILABILITY, CATEGORIES, SALE_UNITS, type Product } from './model';
import { ProductCard } from './ProductCard';

const EMPTY = {
  query: '',
  category: '',
  brand: '',
  availability: '',
  saleUnit: '',
  status: 'active',
};

type Filters = typeof EMPTY;

const Choice = (props: {
  label: string;
  value: string;
  options: [value: string, label: string][];
  onChange: (value: string) => void;
}) => (
  <select
    aria-label={props.label}
    value={props.value}
    onChange={(e) => props.onChange(e.target.value)}
  >
    {props.options.map(([value, label]) => (
      <option key={value} value={value}>
        {label}
      </option>
    ))}
  </select>
);

export const CatalogPage = () => {
  const { role } = useProfile();
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const query = useDebounced(filters.query);
  const brands = useResource<{ items: string[] }>('/products/brands');

  const params = new URLSearchParams({ page: String(page), limit: '24', sort });
  for (const [key, value] of Object.entries({ ...filters, query: query.trim() })) {
    if (value) params.set(key, value);
  }
  const list = useResource<{ items: Product[]; pageInfo: PageInfo }>(`/products?${params}`);

  const filter = (patch: Partial<Filters>) => {
    setFilters({ ...filters, ...patch });
    setPage(1);
  };
  const filtered = Object.entries(filters).some(([k, v]) => v !== EMPTY[k as keyof Filters]);

  return (
    <div className="page">
      <div className="heading">
        <div>
          <h1>{t('Каталог')}</h1>
          <p className="hint">
            {list.data ? t('Найдено товаров: {0}', list.data.pageInfo.total) : ' '}
          </p>
        </div>
        {canManageCatalog(role) && (
          <Link to="/catalog/new" className="action">
            <Plus size={18} aria-hidden="true" />
            {t('Добавить товар')}
          </Link>
        )}
      </div>

      <div className="chips" role="group" aria-label={t('Категория')}>
        {[['', t('Все категории')], ...Object.entries(CATEGORIES)].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filters.category === value}
            onClick={() => filter({ category: value ?? '' })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="filters">
        <input
          type="search"
          aria-label={t('Поиск товара')}
          placeholder={t('Название, бренд или SKU')}
          value={filters.query}
          onChange={(e) => filter({ query: e.target.value })}
        />
        <Choice
          label={t('Производитель')}
          value={filters.brand}
          options={[
            ['', t('Все производители')],
            ...(brands.data?.items ?? []).map((b): [string, string] => [b, b]),
          ]}
          onChange={(brand) => filter({ brand })}
        />
        <Choice
          label={t('Наличие')}
          value={filters.availability}
          options={[['', t('Любое наличие')], ...Object.entries(AVAILABILITY)]}
          onChange={(availability) => filter({ availability })}
        />
        <Choice
          label={t('Единица продажи')}
          value={filters.saleUnit}
          options={[['', t('Любая продажа')], ...Object.entries(SALE_UNITS)]}
          onChange={(saleUnit) => filter({ saleUnit })}
        />
        <Choice
          label={t('Статус')}
          value={filters.status}
          options={[
            ['active', t('Активные')],
            ['archived', t('Архивные')],
            ['all', t('Все')],
          ]}
          onChange={(status) => filter({ status })}
        />
        <Choice
          label={t('Сортировка')}
          value={sort}
          options={[
            ['name', t('По названию')],
            ['price_asc', t('Сначала дешевле за м²')],
            ['price_desc', t('Сначала дороже за м²')],
            ['new', t('Сначала новые')],
          ]}
          onChange={(value) => {
            setSort(value);
            setPage(1);
          }}
        />
        {filtered && (
          <button type="button" onClick={() => filter(EMPTY)}>
            {t('Сбросить фильтры')}
          </button>
        )}
      </div>

      <LoadState {...list} />
      {list.data?.items.length === 0 && (
        <p className="empty">{filtered ? t('Ничего не найдено.') : t('Товаров пока нет.')}</p>
      )}
      <ul className="covering-grid">
        {list.data?.items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </ul>
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}
    </div>
  );
};
