export interface PageInfo {
  page: number;
  limit: number;
  total: number;
}

export const LoadState = (props: {
  loading: boolean;
  error: string | undefined;
  reload: () => void;
}) => {
  if (props.loading) return <p role="status">Загрузка…</p>;
  if (!props.error) return null;
  return (
    <p className="alert" role="alert">
      {props.error}{' '}
      <button type="button" onClick={props.reload}>
        Повторить
      </button>
    </p>
  );
};

export const Pagination = ({
  info,
  onPage,
}: {
  info: PageInfo;
  onPage: (page: number) => void;
}) => {
  const pages = Math.max(1, Math.ceil(info.total / info.limit));
  if (pages <= 1 && info.page <= 1) return null;
  return (
    <p>
      <button type="button" disabled={info.page <= 1} onClick={() => onPage(info.page - 1)}>
        Назад
      </button>{' '}
      {info.page} из {pages}{' '}
      <button type="button" disabled={info.page >= pages} onClick={() => onPage(info.page + 1)}>
        Далее
      </button>
    </p>
  );
};
