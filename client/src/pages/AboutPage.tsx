import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function AboutPage() {
  useDocumentTitle('О проекте — NEON VAULT');

  return (
    <div className="container page about-page">
      <h1 className="page__title">О проекте</h1>

      <div className="about-intro">
        <p>
          NEON VAULT — каталог видеоигр: поиск по названию, студии, жанру и платформе, рейтинги игроков,
          отзывы, системные требования и хронология релизов. Сайт не продаёт игры: цен, корзины и партнёрских
          ссылок здесь нет.
        </p>
        <p>
          Все данные приходят из базы данных PostgreSQL. Игры, жанры, платформы, студии и требования добавляют
          администраторы; оценки и тексты пишут игроки; порядок в отзывах поддерживают модераторы.
        </p>
      </div>

      <section className="about-block">
        <h2 className="about-block__title">Как считается рейтинг</h2>
        <p>
          Рейтинг — среднее арифметическое оценок опубликованных отзывов по шкале от 0 до 5, округлённое до
          одного знака. Он пересчитывается после каждого изменения отзыва, а скрытые модератором отзывы в
          расчёте не участвуют. Если отзывов нет, игра показывает «Пока нет оценок».
        </p>
      </section>

      <section className="about-block">
        <h2 className="about-block__title">Кто ведёт каталог</h2>
        <dl className="roles">
          <div className="roles__row">
            <dt>Гость</dt>
            <dd>Смотрит каталог, игры, топ, хронологию и отзывы без регистрации.</dd>
          </div>
          <div className="roles__row">
            <dt>Пользователь</dt>
            <dd>Оставляет один отзыв на игру, редактирует и удаляет его, меняет профиль и пароль.</dd>
          </div>
          <div className="roles__row">
            <dt>Модератор</dt>
            <dd>Скрывает отзывы, нарушающие правила, и восстанавливает их с причиной.</dd>
          </div>
          <div className="roles__row">
            <dt>Администратор</dt>
            <dd>Ведёт игры, жанры, платформы, разработчиков, издателей и роли пользователей.</dd>
          </div>
        </dl>
      </section>

      <section className="about-block">
        <h2 className="about-block__title">Откуда данные</h2>
        <p>
          Карточки игр и справочники заполняют администраторы. Оценки и тексты отзывов оставляют
          зарегистрированные игроки. Скрытие и восстановление отзывов выполняют модераторы; каждое действие
          сохраняется в базе с причиной и автором.
        </p>
      </section>

      <Link className="btn btn--lime" to="/catalog">Открыть каталог</Link>
    </div>
  );
}
