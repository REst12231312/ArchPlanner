import { t } from '../../i18n';
import type { Studio } from './useStudio';

/** Черновик, конфликт версий и ошибки сохранения — всё, что требует внимания. */
export const StudioNotices = (props: {
  studio: Studio;
  roomVersion: number;
  readOnly: boolean;
}) => {
  const { studio } = props;
  return (
    <div className="notices">
      {studio.draft && (
        <div className="alert" role="alert">
          {t('В этом браузере остался несохранённый черновик.')}
          {studio.draft.version !== props.roomVersion &&
            t(' После него комнату уже меняли: восстановление заменит эти изменения.')}{' '}
          <button type="button" disabled={props.readOnly} onClick={studio.restoreDraft}>
            {t('Восстановить')}
          </button>{' '}
          <button type="button" onClick={studio.discardDraft}>
            {t('Удалить черновик')}
          </button>
        </div>
      )}
      {studio.snapshot.state === 'conflict' && (
        <div className="alert" role="alert">
          {t(
            'Комнату изменил кто-то другой. Автосохранение остановлено, ваши изменения не отправлены.',
          )}{' '}
          <button type="button" onClick={() => void studio.loadLatest()}>
            {t('Загрузить актуальную версию')}
          </button>{' '}
          <button type="button" disabled={studio.invalid} onClick={() => void studio.overwrite()}>
            {t('Сохранить мои изменения поверх')}
          </button>
        </div>
      )}
      {studio.snapshot.state === 'error' && (
        <p className="alert" role="alert">
          {studio.snapshot.error} {t('Черновик сохранён в этом браузере.')}
        </p>
      )}
      {studio.failure && (
        <p className="alert" role="alert">
          {studio.failure}
        </p>
      )}
    </div>
  );
};
