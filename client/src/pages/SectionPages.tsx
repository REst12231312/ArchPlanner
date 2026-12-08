import { Link } from 'react-router';
import { t } from '../i18n';

export const NotFoundPage = () => (
  <div className="page">
    <h1>{t('Страница не найдена')}</h1>
    <Link to="/">{t('На главную')}</Link>
  </div>
);
