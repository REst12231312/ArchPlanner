import { Copy, Download, Printer } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { LoadState } from '../../components/states';
import { useResource } from '../../components/useResource';
import { t } from '../../i18n';
import { pdfUrl, type Quote } from './model';
import { QuotePaper } from './QuotePaper';

/** Выпущенное предложение: просмотр, печать, PDF и новая версия на его основе. */
export const QuoteViewPage = () => {
  const { id = '' } = useParams();
  const resource = useResource<{ quote: Quote }>(`/quotes/${encodeURIComponent(id)}`);
  const quote = resource.data?.quote;

  return (
    <div className="page">
      <p className="no-print">
        <Link to="/proposals">{t('← Предложения')}</Link>
      </p>
      <LoadState {...resource} />
      {quote && (
        <>
          <div className="heading no-print">
            <h1>{quote.number}</h1>
            <div className="quote-actions">
              <a className="action" href={pdfUrl(quote.id)} download={`${quote.number}.pdf`}>
                <Download size={16} aria-hidden="true" />
                {t('Скачать PDF')}
              </a>
              <button type="button" onClick={() => window.print()}>
                <Printer size={16} aria-hidden="true" />
                {t('Печать')}
              </button>
              <Link
                className="secondary"
                to={`/projects/${quote.projectId}/quote?revise=${quote.id}`}
              >
                <Copy size={16} aria-hidden="true" />
                {t('Новая версия')}
              </Link>
              <Link to={`/projects/${quote.projectId}`}>{t('К проекту')}</Link>
            </div>
          </div>
          <QuotePaper document={quote} />
        </>
      )}
    </div>
  );
};
