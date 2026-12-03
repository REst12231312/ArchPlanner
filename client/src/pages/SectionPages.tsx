import { Link } from 'react-router';
import { useProfile } from '../features/auth/context';

const Empty = ({ title, text }: { title: string; text: string }) => (
  <section className="empty">
    <h2>{title}</h2>
    <p>{text}</p>
  </section>
);

export const DashboardPage = () => {
  const { user } = useProfile();
  return (
    <div className="page">
      <h1>Здравствуйте, {user.fullName}</h1>
      <div className="grid">
        <Empty title="Последние проекты" text="Проектов пока нет. Раздел появится в Спринте 3." />
        <Empty title="Активные проекты" text="Здесь будут проекты в работе." />
        <section className="empty">
          <h2>Быстрые действия</h2>
          <p>
            <Link to="/studio-demo">Открыть 3D-демо комнаты</Link>
          </p>
        </section>
      </div>
    </div>
  );
};

const section = (title: string, text: string) => () => (
  <div className="page">
    <h1>{title}</h1>
    <Empty title="Пока пусто" text={text} />
  </div>
);

export const ProjectsPage = section('Проекты', 'Создание проектов и комнат появится в Спринте 3.');
export const CustomersPage = section('Клиенты', 'База клиентов появится в Спринте 2.');
export const CatalogPage = section('Каталог', 'Товары, фото и текстуры появятся в Спринте 2.');

export const NotFoundPage = () => (
  <div className="page">
    <h1>Страница не найдена</h1>
    <Link to="/">На главную</Link>
  </div>
);
