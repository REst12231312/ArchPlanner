import { t } from '../../i18n';
import { useId, useState } from 'react';
import { api, errorMessage } from '../../services/api';
import type { FileLinks } from './model';

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 8 * 1024 * 1024;

export const FileUpload = (props: {
  label: string;
  purpose: 'image' | 'texture' | 'logo';
  value: FileLinks | null;
  onChange: (file: FileLinks | null) => void;
  onBusy: (busy: boolean) => void;
}) => {
  const id = useId();
  const [state, setState] = useState<{ busy: boolean; error: string }>({ busy: false, error: '' });

  const upload = async (file: File) => {
    if (!TYPES.includes(file.type) || file.size > MAX_BYTES) {
      setState({ busy: false, error: t('Нужен JPEG, PNG или WebP до 8 МБ') });
      return;
    }
    setState({ busy: true, error: '' });
    props.onBusy(true);
    try {
      const result = await api<{ file: FileLinks }>(`/files?purpose=${props.purpose}`, {
        method: 'POST',
        body: file,
      });
      props.onChange(result.file);
      setState({ busy: false, error: '' });
    } catch (error) {
      setState({ busy: false, error: errorMessage(error) });
    } finally {
      props.onBusy(false);
    }
  };

  return (
    <div className="field">
      <label htmlFor={id}>{props.label}</label>
      {props.value && (
        <div className="preview">
          <img src={props.value.thumbUrl} alt={props.label} />
          <button type="button" onClick={() => props.onChange(null)}>
            {t('Убрать')}
          </button>
        </div>
      )}
      <input
        id={id}
        type="file"
        accept={TYPES.join(',')}
        disabled={state.busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void upload(file);
        }}
      />
      {state.busy && <span role="status">{t('Загружаем…')}</span>}
      {state.error && (
        <span className="error" role="alert">
          {state.error}
        </span>
      )}
    </div>
  );
};
