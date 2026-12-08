import { t } from '../../i18n';
import { LoadState } from '../../components/states';
import { formatMoney } from '../../shared/money';
import { decimal } from './model';
import { usePreview, type EstimateRequest } from './usePreview';

/** Итог в панели Room Studio: считается сервером по последней сохранённой версии комнаты. */
export const StudioTotal = (props: { projectId: string; request: EstimateRequest | null }) => {
  const preview = usePreview(props.projectId, props.request);
  if (!props.request) {
    return <p className="hint">{t('Итог появится после сохранения комнаты с покрытием.')}</p>;
  }
  const calculation = preview.data;
  const item = calculation?.items[0];
  return (
    <>
      <LoadState {...preview} />
      {calculation && item && (
        <p className="total">
          {t('С запасом:')} {decimal(calculation.input.areaWithWasteM2)} {t('м²')}
          {item.packCount !== null && (
            <>
              {' '}
              {t('· упаковок:')} {item.packCount}
            </>
          )}
          <br />
          {t('Предварительно:')} <strong>{formatMoney(calculation.totalMinor)}</strong>
        </p>
      )}
    </>
  );
};
