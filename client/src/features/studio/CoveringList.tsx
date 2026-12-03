import { useState } from 'react';
import { Link } from 'react-router';
import { LoadState, Pagination, type PageInfo } from '../../components/states';
import { useDebounced } from '../../components/useDebounced';
import { useResource } from '../../components/useResource';
import { priceLabel, type Product } from '../catalog/model';

export const CoveringList = (props: {
  selectedId: string | null;
  disabled: boolean;
  onSelect: (product: Product | null) => void;
}) => {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounced(search);
  const params = new URLSearchParams({ page: String(page), limit: '20' });
  if (query.trim()) params.set('query', query.trim());
  const list = useResource<{ items: Product[]; pageInfo: PageInfo }>(`/products?${params}`);

  return (
    <aside aria-label="Каталог покрытий">
      <h2>Покрытия</h2>
      <input
        type="search"
        aria-label="Поиск покрытия"
        placeholder="Название, бренд, SKU"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
      />
      <LoadState {...list} />
      {list.data?.items.length === 0 && (
        <p className="hint">
          {query ? 'Ничего не найдено.' : <Link to="/catalog">В каталоге пока нет товаров</Link>}
        </p>
      )}
      {props.selectedId && (
        <button
          type="button"
          className="material"
          disabled={props.disabled}
          onClick={() => props.onSelect(null)}
        >
          Убрать покрытие
        </button>
      )}
      {list.data?.items.map((product) => {
        const picture = product.image ?? product.texture;
        return (
          <button
            key={product.id}
            type="button"
            className="material"
            aria-pressed={product.id === props.selectedId}
            disabled={props.disabled}
            onClick={() => props.onSelect(product)}
          >
            {picture ? <img src={picture.thumbUrl} alt="" loading="lazy" /> : <span />}
            <span className="material-text">
              {product.name}
              <small>{priceLabel(product)}</small>
            </span>
          </button>
        );
      })}
      {list.data && <Pagination info={list.data.pageInfo} onPage={setPage} />}
    </aside>
  );
};
