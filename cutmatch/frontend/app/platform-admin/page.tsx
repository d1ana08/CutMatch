
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { api } from "@/lib/api";
import styles from "./admin.module.css";


type Tab =
  | "overview"
  | "organizations"
  | "users"
  | "bookings"
  | "reviews";


type Stats = {
  users: number;
  active_users: number;
  organizations: number;
  pending_organizations: number;
  active_organizations: number;
  blocked_organizations: number;
  barbers: number;
  active_barbers: number;
  services: number;
  bookings: number;
  confirmed_bookings: number;
  completed_bookings: number;
  cancelled_bookings: number;
  completed_amount: string;
  reviews: number;
  average_rating: number | null;
};


type Organization = {
  id: number;
  name: string;
  type: string;
  description: string;
  city: string;
  district: string;
  address: string;
  phone: string;
  status: string;
  barbers_count: number;
};


type User = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  is_active: boolean;
  is_staff: boolean;
  is_superuser: boolean;
  date_joined: string;
};


type Booking = {
  id: number;
  client_name: string;
  barber_name: string;
  service_name: string;
  organization_name: string;
  start: string;
  end: string;
  price: string;
  duration: number;
  status: string;
};


type Review = {
  id: number;
  booking: number;
  client_name: string;
  barber_name: string;
  organization_name: string;
  rating: number;
  comment: string;
  created_at: string;
};


type Page<T> = {
  count: number;
  results: T[];
  next: string | null;
};


type AdminAccess = {
  id: number;
  username: string;
  is_superuser: boolean;
};


const tabNames: Record<Tab, string> = {
  overview: "Обзор",
  organizations: "Организации",
  users: "Пользователи",
  bookings: "Бронирования",
  reviews: "Отзывы",
};


const statusNames: Record<string, string> = {
  pending: "На модерации",
  active: "Активна",
  blocked: "Заблокирована",
  confirmed: "Подтверждено",
  in_progress: "В процессе",
  completed: "Завершено",
  cancelled: "Отменено",
  no_show: "Неявка",
};


function formatDate(value: string) {

  return new Date(value).toLocaleString("ru-RU", {

    timeZone: "Asia/Bishkek",

    day: "2-digit",

    month: "2-digit",

    year: "numeric",

    hour: "2-digit",

    minute: "2-digit",

  });

}


function formatMoney(value: string) {

  return Number(value).toLocaleString("ru-RU", {
    maximumFractionDigits: 2,
  }) + " сом";

}


export default function PlatformAdminPage() {

  const [admin, setAdmin] =
    useState<AdminAccess | null>(null);

  const [stats, setStats] =
    useState<Stats | null>(null);

  const [organizations, setOrganizations] =
    useState<Organization[]>([]);

  const [users, setUsers] =
    useState<User[]>([]);

  const [bookings, setBookings] =
    useState<Booking[]>([]);

  const [reviews, setReviews] =
    useState<Review[]>([]);

  const [tab, setTab] =
    useState<Tab>("overview");

  const [search, setSearch] =
    useState("");

  const [filter, setFilter] =
    useState("");

  const [activeQuery, setActiveQuery] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [count, setCount] =
    useState(0);

  const [hasNext, setHasNext] =
    useState(false);

  const [initializing, setInitializing] =
    useState(true);

  const [loading, setLoading] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");


  useEffect(() => {

    let active = true;

    async function initialize() {

      try {

        const access = await api<AdminAccess>(
          "/platform-admin/access/"
        );

        if (!active) return;

        setAdmin(access);

        const data = await api<Stats>(
          "/platform-admin/stats/"
        );

        if (active) {
          setStats(data);
        }

      } catch (error) {

        if (active) {

          setError(

            error instanceof Error

              ? error.message

              : "Не удалось открыть панель."

          );

        }

      } finally {

        if (active) {
          setInitializing(false);
        }

      }

    }

    initialize();

    return () => {
      active = false;
    };

  }, []);


  async function refreshStats() {

    const data = await api<Stats>(
      "/platform-admin/stats/"
    );

    setStats(data);

  }


  async function loadTab(

    selectedTab: Tab,

    query = "",

    pageNumber = 1

  ) {

    setLoading(true);

    setError("");

    try {

      if (selectedTab === "overview") {

        await refreshStats();

        return;

      }

      const params = new URLSearchParams(query);

      params.set("page", String(pageNumber));

      const path =

        `/platform-admin/${selectedTab}/?${params.toString()}`;

      if (selectedTab === "organizations") {

        const data = await api<Page<Organization>>(path);

        setOrganizations(data.results);

        setCount(data.count);

        setHasNext(Boolean(data.next));

      } else if (selectedTab === "users") {

        const data = await api<Page<User>>(path);

        setUsers(data.results);

        setCount(data.count);

        setHasNext(Boolean(data.next));

      } else if (selectedTab === "bookings") {

        const data = await api<Page<Booking>>(path);

        setBookings(data.results);

        setCount(data.count);

        setHasNext(Boolean(data.next));

      } else if (selectedTab === "reviews") {

        const data = await api<Page<Review>>(path);

        setReviews(data.results);

        setCount(data.count);

        setHasNext(Boolean(data.next));

      }

      setPage(pageNumber);

      setActiveQuery(query);

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Ошибка загрузки данных."

      );

    } finally {

      setLoading(false);

    }

  }


  function openTab(
    selectedTab: Tab,
    initialFilter = ""
  ) {

    setTab(selectedTab);

    setSearch("");

    setFilter(initialFilter);

    setPage(1);

    setCount(0);

    setHasNext(false);

    setActiveQuery("");

    setMessage("");

    const params = new URLSearchParams();

    if (initialFilter) {

      params.set(
        selectedTab === "reviews"
          ? "rating"
          : "status",
        initialFilter
      );

    }

    loadTab(selectedTab, params.toString());

  }


  function applyFilters() {

    const params = new URLSearchParams();

    if (search.trim()) {

      params.set("search", search.trim());

    }

    if (filter) {

      params.set(

        tab === "reviews"
          ? "rating"
          : "status",

        filter

      );

    }

    loadTab(tab, params.toString());

  }


  function resetFilters() {

    setSearch("");

    setFilter("");

    loadTab(tab);

  }


  async function moderateOrganization(

    organization: Organization,

    action: "approve" | "block" | "restore"

  ) {

    const labels = {

      approve: "Одобрить",

      block: "Заблокировать или отклонить",

      restore: "Вернуть на модерацию",

    };

    if (!window.confirm(

      `${labels[action]} организацию "${organization.name}"?`

    )) {

      return;

    }

    setBusy(true);

    setError("");

    setMessage("");

    try {

      await api(

        `/platform-admin/organizations/${organization.id}/${action}/`,

        {

          method: "POST",

          body: JSON.stringify({}),

        }

      );

      setMessage("Статус организации изменён.");

      await loadTab("organizations", activeQuery, 1);

      await refreshStats();

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось изменить статус."

      );

    } finally {

      setBusy(false);

    }

  }


  if (initializing) {

    return (

      <main className="auth-page">

        Загрузка административной панели...

      </main>

    );

  }


  if (!admin) {

    return (

      <main className="auth-page">

        <div className="auth-card">

          <h1>Панель недоступна</h1>

          <p>

            Для доступа необходима учётная запись

            администратора платформы.

          </p>

          {error && (

            <div className="auth-error">

              {error}

            </div>

          )}

          <Link href="/login" className="primary-link">

            Войти в аккаунт

          </Link>

          <Link href="/">На главную</Link>

        </div>

      </main>

    );

  }


  const currentCount =

    tab === "organizations"

      ? organizations.length

      : tab === "users"

        ? users.length

        : tab === "bookings"

          ? bookings.length

          : reviews.length;


  return (

    <div className={styles.dashboard} data-cutmatch-workspace>

      <aside className={styles.sidebar} data-workspace-sidebar>

        <Link href="/" className={styles.logo}>

          CUT<span>MATCH.</span>

        </Link>

        <p className={styles.workspace}>

          PLATFORM ADMINISTRATION

        </p>


        <div className={styles.adminAccount}>

          <div className={styles.adminAvatar}>

            SA

          </div>

          <strong>{admin.username}</strong>

          <span>Super Administrator</span>

        </div>


        <nav className={styles.menu}>

          {(Object.keys(tabNames) as Tab[]).map(

            (key) => (

              <button

                key={key}

                disabled={loading || busy}

                className={

                  tab === key

                    ? styles.activeMenu

                    : styles.menuButton

                }

                onClick={() => openTab(key)}

              >

                {tabNames[key]}

              </button>

            )

          )}

          <Link href="/profile">

            Мой профиль

          </Link>

          <Link href="/">

            На платформу

          </Link>

        </nav>


        <div className={styles.sidebarFooter}>

          CUTMATCH ADMIN v1.0

        </div>

      </aside>


      <main className={styles.main}>

        <header className={styles.heading}>

          <div>

            <span className="eyebrow">

              УПРАВЛЕНИЕ ПЛАТФОРМОЙ

            </span>

            <h1>{tabNames[tab]}</h1>

            <p>

              Административная панель CutMatch.

            </p>

          </div>

          <button

            disabled={loading || busy}

            onClick={() => loadTab(tab, activeQuery, page)}

          >

            Обновить данные

          </button>

        </header>


        {error && (

          <div className="auth-error" role="alert">

            {error}

          </div>

        )}


        {message && (

          <div className={styles.message} role="status">

            {message}

          </div>

        )}


        {loading ? (

          <div className={styles.panel}>

            Загрузка данных...

          </div>

        ) : (

          <>


            {tab === "overview" && stats && (

              <>

                <section className={styles.stats}>

                  <article>

                    <span>Пользователи</span>

                    <strong>{stats.users}</strong>

                    <small>

                      Активных: {stats.active_users}

                    </small>

                  </article>

                  <article>

                    <span>Организации</span>

                    <strong>{stats.organizations}</strong>

                    <small>

                      Активных: {stats.active_organizations}

                    </small>

                  </article>

                  <article>

                    <span>Мастера</span>

                    <strong>{stats.barbers}</strong>

                    <small>

                      Активных: {stats.active_barbers}

                    </small>

                  </article>

                  <article>

                    <span>Бронирования</span>

                    <strong>{stats.bookings}</strong>

                    <small>

                      Завершено: {stats.completed_bookings}

                    </small>

                  </article>

                  <article>

                    <span>На модерации</span>

                    <strong>{stats.pending_organizations}</strong>

                    <button

                      onClick={() =>

                        openTab("organizations", "pending")

                      }

                    >

                      Проверить заявки

                    </button>

                  </article>

                  <article>

                    <span>Услуги</span>

                    <strong>{stats.services}</strong>

                    <small>

                      Всего на платформе

                    </small>

                  </article>

                  <article>

                    <span>Отзывы</span>

                    <strong>{stats.reviews}</strong>

                    <small>

                      Средний рейтинг: {

                        stats.average_rating ?? "—"

                      }

                    </small>

                  </article>

                  <article>

                    <span>Стоимость завершённых услуг</span>

                    <strong className={styles.amount}>

                      {formatMoney(stats.completed_amount)}

                    </strong>

                    <small>

                      Не является подтверждённой выручкой

                    </small>

                  </article>

                </section>


                <div className={styles.overviewGrid}>

                  <section className={styles.panel}>

                    <h2>Статусы организаций</h2>

                    {[

                      ["Активные", stats.active_organizations, "var(--success)"],

                      ["На модерации", stats.pending_organizations, "var(--star)"],

                      ["Заблокированные", stats.blocked_organizations, "var(--danger)"],

                    ].map(([label, value, color]) => (

                      <div

                        className={styles.chartRow}

                        key={String(label)}

                      >

                        <div className={styles.chartLabel}>

                          <span>{label}</span>

                          <strong>{value}</strong>

                        </div>

                        <div className={styles.track}>

                          <div

                            style={{

                              width: `${stats.organizations
                                ? Number(value) / stats.organizations * 100
                                : 0}%`,

                              background: String(color),

                            }}

                          />

                        </div>

                      </div>

                    ))}

                  </section>


                  <section className={styles.panel}>

                    <h2>Бронирования</h2>

                    {[

                      ["Подтверждённые", stats.confirmed_bookings, "var(--info)"],

                      ["Завершённые", stats.completed_bookings, "var(--success)"],

                      ["Отменённые", stats.cancelled_bookings, "var(--danger)"],

                    ].map(([label, value, color]) => (

                      <div

                        key={String(label)}

                        className={styles.chartRow}

                      >

                        <div className={styles.chartLabel}>

                          <span>{label}</span>

                          <strong>{value}</strong>

                        </div>

                        <div className={styles.track}>

                          <div

                            style={{

                              width: `${stats.bookings
                                ? Number(value) / stats.bookings * 100
                                : 0}%`,

                              background: String(color),

                            }}

                          />

                        </div>

                      </div>

                    ))}

                  </section>

                </div>

              </>

            )}


            {tab !== "overview" && (

              <>

                <section className={styles.panel}>

                  <form

                    className={styles.filters}

                    onSubmit={(event) => {

                      event.preventDefault();

                      applyFilters();

                    }}

                  >

                    <input

                      placeholder="Поиск..."

                      aria-label="Поиск"

                      value={search}

                      onChange={(event) =>

                        setSearch(event.target.value)

                      }

                    />


                    {tab === "organizations" && (

                      <select

                        value={filter}

                        onChange={(event) =>

                          setFilter(event.target.value)

                        }

                      >

                        <option value="">Все статусы</option>

                        <option value="pending">На модерации</option>

                        <option value="active">Активные</option>

                        <option value="blocked">Заблокированные</option>

                      </select>

                    )}


                    {tab === "bookings" && (

                      <select

                        value={filter}

                        onChange={(event) =>

                          setFilter(event.target.value)

                        }

                      >

                        <option value="">Все статусы</option>

                        <option value="confirmed">Подтверждённые</option>

                        <option value="in_progress">В процессе</option>

                        <option value="completed">Завершённые</option>

                        <option value="cancelled">Отменённые</option>

                        <option value="no_show">Неявка</option>

                      </select>

                    )}


                    {tab === "reviews" && (

                      <select

                        value={filter}

                        onChange={(event) =>

                          setFilter(event.target.value)

                        }

                      >

                        <option value="">Все оценки</option>

                        {[5, 4, 3, 2, 1].map((star) => (

                          <option key={star} value={star}>

                            {star} ★

                          </option>

                        ))}

                      </select>

                    )}


                    <button disabled={busy}>

                      Найти

                    </button>

                    <button

                      type="button"

                      className={styles.secondary}

                      disabled={busy}

                      onClick={resetFilters}

                    >

                      Сбросить

                    </button>

                  </form>

                </section>


                <section className={styles.panel}>

                  <div className={styles.listHeading}>

                    <h2>{tabNames[tab]}</h2>

                    <span>Всего: {count}</span>

                  </div>


                  {currentCount === 0 && !error && (

                    <div className={styles.empty}>

                      Данные пока отсутствуют.

                    </div>

                  )}


                  {tab === "organizations" && (

                    <div className={styles.tableWrapper}>

                      <table className={styles.table}>

                        <thead>

                          <tr>

                            <th>ID</th>

                            <th>Организация</th>

                            <th>Адрес</th>

                            <th>Мастера</th>

                            <th>Статус</th>

                            <th>Действия</th>

                          </tr>

                        </thead>

                        <tbody>

                          {organizations.map((item) => (

                            <tr key={item.id}>

                              <td>#{item.id}</td>

                              <td>

                                <strong>{item.name}</strong>

                                <small>

                                  {item.type === "private"

                                    ? "Частный мастер"

                                    : "Барбершоп"}

                                </small>

                                <small>{item.phone}</small>

                                <small>{item.description}</small>

                              </td>

                              <td>

                                {item.city}, {item.address}

                              </td>

                              <td>{item.barbers_count}</td>

                              <td>

                                <span className={

                                  styles[item.status] || styles.unknown

                                }>

                                  {statusNames[item.status] || item.status}

                                </span>

                              </td>

                              <td>

                                <div className={styles.actions}>

                                  {item.status === "pending" && (

                                    <>

                                      <button

                                        disabled={busy}

                                        onClick={() =>

                                          moderateOrganization(item, "approve")

                                        }

                                      >

                                        Одобрить

                                      </button>

                                      <button

                                        disabled={busy}

                                        className={styles.danger}

                                        onClick={() =>

                                          moderateOrganization(item, "block")

                                        }

                                      >

                                        Отклонить

                                      </button>

                                    </>

                                  )}

                                  {item.status === "active" && (

                                    <>

                                      <button

                                        disabled={busy}

                                        className={styles.danger}

                                        onClick={() =>

                                          moderateOrganization(item, "block")

                                        }

                                      >

                                        Заблокировать

                                      </button>

                                      <Link href={`/organizations/${item.id}`}>

                                        Открыть профиль

                                      </Link>

                                    </>

                                  )}

                                  {item.status === "blocked" && (

                                    <button

                                      disabled={busy}

                                      onClick={() =>

                                        moderateOrganization(item, "restore")

                                      }

                                    >

                                      На модерацию

                                    </button>

                                  )}

                                </div>

                              </td>

                            </tr>

                          ))}

                        </tbody>

                      </table>

                    </div>

                  )}


                  {tab === "users" && (

                    <div className={styles.tableWrapper}>

                      <table className={styles.table}>

                        <thead>

                          <tr>

                            <th>ID</th>

                            <th>Пользователь</th>

                            <th>Email</th>

                            <th>Телефон</th>

                            <th>Доступ</th>

                            <th>Регистрация</th>

                          </tr>

                        </thead>

                        <tbody>

                          {users.map((item) => (

                            <tr key={item.id}>

                              <td>#{item.id}</td>

                              <td>

                                <strong>

                                  {`${item.first_name} ${item.last_name}`.trim()

                                    || item.username}

                                </strong>

                                <small>@{item.username}</small>

                              </td>

                              <td>{item.email}</td>

                              <td>{item.phone || "—"}</td>

                              <td>

                                <span className={

                                  item.is_active

                                    ? styles.active

                                    : styles.blocked

                                }>

                                  {item.is_active

                                    ? "Активен"

                                    : "Отключён"}

                                </span>

                                <small>

                                  {item.is_superuser

                                    ? "Super Admin"

                                    : item.is_staff

                                      ? "Staff"

                                      : "Пользователь"}

                                </small>

                              </td>

                              <td>{formatDate(item.date_joined)}</td>

                            </tr>

                          ))}

                        </tbody>

                      </table>

                    </div>

                  )}


                  {tab === "bookings" && (

                    <div className={styles.tableWrapper}>

                      <table className={styles.table}>

                        <thead>

                          <tr>

                            <th>ID</th>

                            <th>Клиент</th>

                            <th>Мастер</th>

                            <th>Услуга</th>

                            <th>Дата</th>

                            <th>Цена</th>

                            <th>Статус</th>

                          </tr>

                        </thead>

                        <tbody>

                          {bookings.map((item) => (

                            <tr key={item.id}>

                              <td>#{item.id}</td>

                              <td>{item.client_name}</td>

                              <td>

                                <strong>{item.barber_name}</strong>

                                <small>{item.organization_name}</small>

                              </td>

                              <td>{item.service_name}</td>

                              <td>{formatDate(item.start)}</td>

                              <td>{formatMoney(item.price)}</td>

                              <td>

                                <span className={

                                  styles[item.status] || styles.unknown

                                }>

                                  {statusNames[item.status] || item.status}

                                </span>

                              </td>

                            </tr>

                          ))}

                        </tbody>

                      </table>

                    </div>

                  )}


                  {tab === "reviews" && (

                    <div className={styles.tableWrapper}>

                      <table className={styles.table}>

                        <thead>

                          <tr>

                            <th>ID</th>

                            <th>Автор</th>

                            <th>Мастер</th>

                            <th>Оценка</th>

                            <th>Комментарий</th>

                            <th>Дата</th>

                          </tr>

                        </thead>

                        <tbody>

                          {reviews.map((item) => (

                            <tr key={item.id}>

                              <td>#{item.id}</td>

                              <td>{item.client_name}</td>

                              <td>

                                <strong>{item.barber_name}</strong>

                                <small>{item.organization_name}</small>

                              </td>

                              <td className={styles.stars}>

                                {item.rating} ★

                              </td>

                              <td>

                                {item.comment || "Без комментария"}

                              </td>

                              <td>{formatDate(item.created_at)}</td>

                            </tr>

                          ))}

                        </tbody>

                      </table>

                    </div>

                  )}


                  {(page > 1 || hasNext) && (

                    <div className={styles.pagination}>

                      <button

                        disabled={busy || page === 1}

                        onClick={() =>

                          loadTab(tab, activeQuery, page - 1)

                        }

                      >

                        Назад

                      </button>

                      <span>Страница {page}</span>

                      <button

                        disabled={busy || !hasNext}

                        onClick={() =>

                          loadTab(tab, activeQuery, page + 1)

                        }

                      >

                        Далее

                      </button>

                    </div>

                  )}

                </section>

              </>

            )}

          </>

        )}

      </main>

    </div>

  );

}
