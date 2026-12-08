import { t } from '../i18n';
export interface PageInfo {
  page: number;
  limit: number;
  total: number;
}

/** Заглушка на месте будущего содержимого; для программ чтения с экрана — текст. */
export const Skeleton = () => (
  <div className="skeleton" role="status">
    <span className="sr-only">{t('Загрузка…')}</span>
    <i />
    <i />
    <i />
  </div>
);

export const LoadState = (props: {
  loading: boolean;
  error: string | undefined;
  reload: () => void;
}) => {
  if (props.loading) return <Skeleton />;
  if (!props.error) return null;
  return (
    <p className="alert" role="alert">
      {props.error}{' '}
      <button type="button" onClick={props.reload}>
        {t('Повторить')}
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
        {t('Назад')}
      </button>{' '}
      {info.page} {t('из')} {pages}{' '}
      <button type="button" disabled={info.page >= pages} onClick={() => onPage(info.page + 1)}>
        {t('Далее')}
      </button>
    </p>
  );
};
