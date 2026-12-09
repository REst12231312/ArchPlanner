import { Download, Upload } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { t } from '../../i18n';
import { api, errorMessage } from '../../services/api';
import { canManageCatalog } from '../../shared/roles';
import { useProfile } from '../auth/context';

interface Row {
  line: number;
  name: string;
  action: 'create' | 'update' | 'error';
  errors: string[];
}

interface Report {
  applied: boolean;
  created: number;
  updated: number;
  failed: number;
  rows: Row[];
}

const actionLabel = (action: Row['action']) =>
  action === 'create' ? t('Будет создан') : action === 'update' ? t('Будет обновлён') : t('Ошибка');

const MAX_BYTES = 1024 * 1024;

export const ImportPage = () => {
  const { role } = useProfile();
  const inputId = useId();
  const [csv, setCsv] = useState<{ name: string; text: string } | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!canManageCatalog(role)) return <Navigate to="/catalog" replace />;

  const send = async (text: string, apply: boolean) => {
    setBusy(true);
    setError('');
    try {
      const result = await api<Report>(`/products/import${apply ? '?apply=1' : ''}`, {
        method: 'POST',
        body: new Blob([text], { type: 'text/csv' }),
      });
      setReport(result);
    } catch (failure) {
      setReport(null);
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  const choose = async (file: File) => {
    setReport(null);
    if (file.size > MAX_BYTES) {
      setCsv(null);
      setError(t('Файл больше 1 МБ: разделите его на части'));
      return;
    }
    const text = await file.text();
    setCsv({ name: file.name, text });
    await send(text, false);
  };

  const ready = report && !report.applied && report.failed === 0 && report.rows.length > 0;

  return (
    <div className="page">
      <p>
        <Link to="/catalog">{t('← Каталог')}</Link>
      </p>
      <h1>{t('Импорт товаров из CSV')}</h1>
      <p className="hint">
        {t(
          'Сохраните таблицу из Excel как «CSV (разделитель — точка с запятой)». Товары с уже существующим артикулом обновятся, остальные будут созданы. Без артикула товар создаётся каждый раз заново. Фотографии и текстуры добавляются в карточке товара.',
        )}
      </p>
      <p>
        <a className="secondary" href="/api/v1/products/import/template" download="products.csv">
          <Download size={18} aria-hidden="true" />
          {t('Скачать образец')}
        </a>
      </p>

      <div className="field">
        <label htmlFor={inputId}>{t('Файл CSV')}</label>
        <input
          id={inputId}
          type="file"
          accept=".csv,.txt,text/csv,text/plain"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void choose(file);
          }}
        />
      </div>
      {busy && <p role="status">{t('Проверяем файл…')}</p>}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {report && (
        <>
          <p
            role="status"
            className={report.applied && report.failed === 0 ? 'success' : undefined}
          >
            {report.applied
              ? t(
                  'Готово. Создано: {0}, обновлено: {1}, с ошибками: {2}.',
                  report.created,
                  report.updated,
                  report.failed,
                )
              : t(
                  'Проверка файла: создать {0}, обновить {1}, ошибок {2}.',
                  report.created,
                  report.updated,
                  report.failed,
                )}
          </p>
          {report.failed > 0 && !report.applied && (
            <p className="hint">
              {t(
                'Пока в файле есть ошибки, ничего не импортируется. Исправьте их и загрузите файл снова.',
              )}
            </p>
          )}
          <table>
            <thead>
              <tr>
                <th>{t('Строка')}</th>
                <th>{t('Товар')}</th>
                <th>{t('Результат')}</th>
                <th>{t('Замечания')}</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row) => (
                <tr key={row.line}>
                  <td>{row.line}</td>
                  <td>{row.name}</td>
                  <td>{actionLabel(row.action)}</td>
                  <td>{row.errors.join('; ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {ready && csv && (
        <button
          type="button"
          className="action"
          disabled={busy}
          onClick={() => void send(csv.text, true)}
        >
          <Upload size={18} aria-hidden="true" />
          {t('Импортировать {0} шт.', report.created + report.updated)}
        </button>
      )}
      {report?.applied && (
        <p>
          <Link to="/catalog">{t('Открыть каталог')}</Link>
        </p>
      )}
    </div>
  );
};
