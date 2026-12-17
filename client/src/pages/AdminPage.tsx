import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { adminApi, catalogApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import type {
  AdminCompanyRow,
  AdminGameForm as AdminGameFormData,
  AdminGameRow,
  AdminGenreRow,
  AdminPlatformRow,
  AdminUserRow,
  Paged,
  Role,
} from '../api/types';
import { AdminEntityForm, type EntityKind } from '../components/admin/AdminEntityForm';
import { AdminGameForm } from '../components/admin/AdminGameForm';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Pagination } from '../components/ui/Pagination';
import { RowsSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useToast } from '../hooks/useToast';
import { ADMIN_PAGE_SIZE } from '../lib/constants';
import { formatDate, formatDateTime, formatNumber, formatRating, reviewsLabel } from '../lib/format';

type TabId = 'games' | 'genres' | 'platforms' | 'developers' | 'publishers' | 'users';

const TABS: { id: TabId; label: string }[] = [
  { id: 'games', label: 'Игры' },
  { id: 'genres', label: 'Жанры' },
  { id: 'platforms', label: 'Платформы' },
  { id: 'developers', label: 'Разработчики' },
  { id: 'publishers', label: 'Издатели' },
  { id: 'users', label: 'Пользователи' },
];

type EntityInitial = {
  id: number;
  name: string;
  description?: string | null;
  manufacturer?: string | null;
  country?: string | null;
  website?: string | null;
};

type DeleteTarget = {
  kind: TabId;
  id: number;
  title: string;
  text: string;
};

export function AdminPage() {
  useDocumentTitle('Админка — NEON VAULT');
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get('tab');
  const tab: TabId = TABS.some((item) => item.id === tabParam) ? (tabParam as TabId) : 'games';

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('title');

  const [gameForm, setGameForm] = useState<{ open: boolean; initial: AdminGameFormData | null }>({ open: false, initial: null });
  const [entityForm, setEntityForm] = useState<{ kind: EntityKind; initial: EntityInitial | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [loadingGame, setLoadingGame] = useState(false);

  type AdminRow = AdminGameRow | AdminGenreRow | AdminPlatformRow | AdminCompanyRow | AdminUserRow;

  const listQuery = useQuery<Paged<AdminRow>>({
    queryKey: qk.adminList(tab, { q: debouncedSearch, page, sort }),
    queryFn: async () => {
      const params = { q: debouncedSearch.trim() || undefined, page, perPage: ADMIN_PAGE_SIZE, sort };
      switch (tab) {
        case 'games': return adminApi.games(params);
        case 'genres': return adminApi.genres(params);
        case 'platforms': return adminApi.platforms(params);
        case 'developers': return adminApi.developers(params);
        case 'publishers': return adminApi.publishers(params);
        case 'users': return adminApi.users(params);
      }
    },
  });

  const summaryQuery = useQuery({ queryKey: qk.adminSummary, queryFn: adminApi.summary });
  const filtersQuery = useQuery({ queryKey: qk.filters, queryFn: catalogApi.filters, staleTime: 5 * 60_000 });

  useEffect(() => {
    setPage(1);
    setSearch('');
  }, [tab]);

  const setTab = (next: TabId) => {
    const params = new URLSearchParams();
    params.set('tab', next);
    setSearchParams(params);
  };

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin'] }),
      queryClient.invalidateQueries({ queryKey: qk.home }),
      queryClient.invalidateQueries({ queryKey: qk.filters }),
      queryClient.invalidateQueries({ queryKey: ['games'] }),
      queryClient.invalidateQueries({ queryKey: ['game'] }),
      queryClient.invalidateQueries({ queryKey: ['releases'] }),
      queryClient.invalidateQueries({ queryKey: ['top'] }),
    ]);
  };

  const openCreate = () => {
    if (tab === 'games') setGameForm({ open: true, initial: null });
    else if (tab === 'users') return;
    else setEntityForm({ kind: tab, initial: null });
  };

  const openEditGame = async (id: number) => {
    setLoadingGame(true);
    try {
      const data = await adminApi.game(id);
      setGameForm({ open: true, initial: data });
    } catch {
      notify('Не удалось открыть игру', 'error');
    } finally {
      setLoadingGame(false);
    }
  };

  const askDelete = (target: DeleteTarget) => setDeleteTarget(target);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      switch (deleteTarget.kind) {
        case 'games': await adminApi.deleteGame(deleteTarget.id); break;
        case 'genres': await adminApi.deleteGenre(deleteTarget.id); break;
        case 'platforms': await adminApi.deletePlatform(deleteTarget.id); break;
        case 'developers': await adminApi.deleteDeveloper(deleteTarget.id); break;
        case 'publishers': await adminApi.deletePublisher(deleteTarget.id); break;
        case 'users': await adminApi.deleteUser(deleteTarget.id); break;
      }
      notify('Удалено');
      setDeleteTarget(null);
      await refresh();
    } catch (error) {
      if (error instanceof ApiError) notify(error.message, 'error');
      else notify('Не удалось удалить. Попробуйте ещё раз', 'error');
    }
  };

  const changeRole = async (row: AdminUserRow, role: Role) => {
    try {
      await adminApi.setRole(row.id, role);
      notify('Роль изменена');
      await refresh();
    } catch (error) {
      if (error instanceof ApiError) notify(error.message, 'error');
      else notify('Не удалось изменить роль', 'error');
    }
  };

  const rows = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const canAdd = tab !== 'users';

  return (
    <div className="container page admin-page">
      <header className="page-head">
        <h1 className="page__title">Админка</h1>
        {summaryQuery.data && (
          <span className="page-head__count">
            {formatNumber(summaryQuery.data.games)} игр · {formatNumber(summaryQuery.data.users)} пользователей
          </span>
        )}
      </header>

      <div className="admin-layout">
        <nav className="admin-tabs" aria-label="Разделы админки">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-tabs__item${tab === item.id ? ' is-active' : ''}`}
              aria-current={tab === item.id ? 'page' : undefined}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <section className="admin-content" aria-busy={listQuery.isFetching}>
          <div className="admin-toolbar">
            <input
              className="input admin-toolbar__search"
              type="search"
              placeholder="Поиск"
              aria-label="Поиск по таблице"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />

            {tab === 'games' && (
              <select
                className="input select admin-toolbar__sort"
                aria-label="Сортировка"
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option value="title">По названию</option>
                <option value="releaseDate">По дате</option>
                <option value="rating">По рейтингу</option>
              </select>
            )}

            {!listQuery.isLoading && <span className="admin-toolbar__count">{formatNumber(total)}</span>}

            {canAdd && (
              <button type="button" className="btn btn--lime admin-toolbar__add" onClick={openCreate}>
                Добавить
              </button>
            )}
          </div>

          {listQuery.isLoading && <RowsSkeleton count={6} />}
          {listQuery.isError && <ErrorState onRetry={() => void listQuery.refetch()} />}

          {!listQuery.isLoading && !listQuery.isError && rows.length === 0 && (
            <EmptyState title="Записей нет" text="Измените поиск или добавьте первую запись." />
          )}

          {rows.length > 0 && tab === 'games' && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Обложка</th>
                    <th scope="col">Название</th>
                    <th scope="col">Дата</th>
                    <th scope="col">Разработчик</th>
                    <th scope="col">Издатель</th>
                    <th scope="col">Рейтинг</th>
                    <th scope="col">Отзывы</th>
                    <th scope="col"><span className="sr-only">Действия</span></th>
                  </tr>
                </thead>
                <tbody>
                  {(rows as AdminGameRow[]).map((row) => (
                    <tr key={row.id}>
                      <td>
                        {row.coverUrl
                          ? <img className="admin-table__cover" src={row.coverUrl} alt="" width={36} height={48} loading="lazy" />
                          : <span className="admin-table__cover admin-table__cover--empty" aria-hidden="true" />}
                      </td>
                      <td>
                        <Link to={`/game/${row.slug}`} className="admin-table__title">{row.title}</Link>
                      </td>
                      <td>{formatDate(row.releaseDate)}</td>
                      <td>{row.developer.name}</td>
                      <td>{row.publisher.name}</td>
                      <td>★ {formatRating(row.rating)}</td>
                      <td>{formatNumber(row.reviewsCount)}</td>
                      <td>
                        <span className="admin-table__actions">
                          <button type="button" className="btn btn--ghost btn--xs" onClick={() => void openEditGame(row.id)} disabled={loadingGame}>
                            Изменить
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger btn--xs"
                            onClick={() =>
                              askDelete({
                                kind: 'games',
                                id: row.id,
                                title: row.title,
                                text: `Удалить игру «${row.title}»? Вместе с ней удалятся ${reviewsLabel(row.reviewsCount)} и требования.`,
                              })
                            }
                          >
                            Удалить
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {rows.length > 0 && tab === 'genres' && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Название</th>
                    <th scope="col">Описание</th>
                    <th scope="col">Игр</th>
                    <th scope="col"><span className="sr-only">Действия</span></th>
                  </tr>
                </thead>
                <tbody>
                  {(rows as AdminGenreRow[]).map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td className="admin-table__muted">{row.description ?? '—'}</td>
                      <td>{formatNumber(row.gamesCount)}</td>
                      <td>
                        <span className="admin-table__actions">
                          <button type="button" className="btn btn--ghost btn--xs" onClick={() => setEntityForm({ kind: 'genres', initial: row })}>
                            Изменить
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger btn--xs"
                            onClick={() => askDelete({ kind: 'genres', id: row.id, title: row.name, text: `Удалить жанр «${row.name}»?` })}
                          >
                            Удалить
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {rows.length > 0 && tab === 'platforms' && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Название</th>
                    <th scope="col">Производитель</th>
                    <th scope="col">Игр</th>
                    <th scope="col"><span className="sr-only">Действия</span></th>
                  </tr>
                </thead>
                <tbody>
                  {(rows as AdminPlatformRow[]).map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td className="admin-table__muted">{row.manufacturer ?? '—'}</td>
                      <td>{formatNumber(row.gamesCount)}</td>
                      <td>
                        <span className="admin-table__actions">
                          <button type="button" className="btn btn--ghost btn--xs" onClick={() => setEntityForm({ kind: 'platforms', initial: row })}>
                            Изменить
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger btn--xs"
                            onClick={() => askDelete({ kind: 'platforms', id: row.id, title: row.name, text: `Удалить платформу «${row.name}»?` })}
                          >
                            Удалить
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(tab === 'developers' || tab === 'publishers') && rows.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Название</th>
                    <th scope="col">Страна</th>
                    <th scope="col">Сайт</th>
                    <th scope="col">Игр</th>
                    <th scope="col"><span className="sr-only">Действия</span></th>
                  </tr>
                </thead>
                <tbody>
                  {(rows as AdminCompanyRow[]).map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td className="admin-table__muted">{row.country ?? '—'}</td>
                      <td className="admin-table__muted">
                        {row.website ? (
                          <a href={row.website} target="_blank" rel="noopener noreferrer">
                            {row.website.replace(/^https?:\/\//, '')}
                          </a>
                        ) : '—'}
                      </td>
                      <td>{formatNumber(row.gamesCount)}</td>
                      <td>
                        <span className="admin-table__actions">
                          <button
                            type="button"
                            className="btn btn--ghost btn--xs"
                            onClick={() => setEntityForm({ kind: tab, initial: row })}
                          >
                            Изменить
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger btn--xs"
                            onClick={() => askDelete({ kind: tab, id: row.id, title: row.name, text: `Удалить «${row.name}»?` })}
                          >
                            Удалить
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {rows.length > 0 && tab === 'users' && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Пользователь</th>
                    <th scope="col">E-mail</th>
                    <th scope="col">Роль</th>
                    <th scope="col">Регистрация</th>
                    <th scope="col">Отзывы</th>
                    <th scope="col"><span className="sr-only">Действия</span></th>
                  </tr>
                </thead>
                <tbody>
                  {(rows as AdminUserRow[]).map((row) => (
                    <tr key={row.id}>
                      <td>
                        <span className="admin-user">
                          {row.avatar
                            ? <img src={row.avatar} alt="" width={28} height={28} loading="lazy" />
                            : <span className="avatar-fallback avatar-fallback--sm">{row.login.charAt(0)}</span>}
                          {row.login}
                        </span>
                      </td>
                      <td className="admin-table__muted">{row.email}</td>
                      <td>
                        <select
                          className="input select select--sm"
                          value={row.role}
                          aria-label={`Роль пользователя ${row.login}`}
                          disabled={row.id === user?.id}
                          onChange={(event) => void changeRole(row, event.target.value as Role)}
                        >
                          <option value="user">Пользователь</option>
                          <option value="moderator">Модератор</option>
                          <option value="admin">Администратор</option>
                        </select>
                      </td>
                      <td>{formatDateTime(row.registeredAt)}</td>
                      <td>{formatNumber(row.reviewsCount)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn--danger btn--xs"
                          disabled={row.id === user?.id}
                          onClick={() =>
                            askDelete({
                              kind: 'users',
                              id: row.id,
                              title: row.login,
                              text: `Удалить пользователя ${row.login}? Его отзывы тоже будут удалены.`,
                            })
                          }
                        >
                          Удалить
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {listQuery.data && listQuery.data.totalPages > 1 && (
            <Pagination page={listQuery.data.page} totalPages={listQuery.data.totalPages} onChange={setPage} />
          )}
        </section>
      </div>

      <AdminGameForm
        open={gameForm.open}
        initial={gameForm.initial}
        meta={filtersQuery.data}
        onClose={() => setGameForm({ open: false, initial: null })}
        onSaved={() => void refresh()}
      />

      <AdminEntityForm
        kind={entityForm?.kind ?? 'genres'}
        open={Boolean(entityForm)}
        initial={entityForm?.initial ?? null}
        onClose={() => setEntityForm(null)}
        onSaved={() => void refresh()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Удалить запись?"
        text={deleteTarget?.text ?? ''}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
