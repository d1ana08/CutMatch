
"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import styles from "./calendar.module.css";


type Organization = {
  id: number;
  name: string;
};

type Barber = {
  id: number;
  organization: number;
  display_name: string;
};

type Booking = {
  id: number;
  organization: number;
  organization_name: string;
  barber: number;
  barber_name: string;
  service: number;
  service_name: string;
  client_name: string;
  client_phone: string;
  start: string;
  end: string;
  price: string;
  duration: number;
  status: string;
};

type Page<T> = {
  results: T[];
  next: string | null;
};

const statusNames: Record<string, string> = {

  confirmed: "Подтверждено",

  in_progress: "В процессе",

  completed: "Завершено",

  cancelled: "Отменено",

  no_show: "Неявка",

};


async function getAll<T>(path: string): Promise<T[]> {

  const result: T[] = [];

  let page = 1;

  const separator = path.includes("?")
    ? "&"
    : "?";

  while (true) {

    const data = await api<Page<T>>(
      `${path}${separator}page=${page}`
    );

    result.push(...data.results);

    if (!data.next) {

      return result;

    }

    page++;

  }

}


function formatDate(value: string) {

  return new Date(value).toLocaleDateString(
    "ru-RU",
    {
      timeZone: "Asia/Bishkek",
      day: "2-digit",
      month: "long",
      year: "numeric",
    }
  );

}


function formatTime(value: string) {

  return new Date(value).toLocaleTimeString(
    "ru-RU",
    {
      timeZone: "Asia/Bishkek",
      hour: "2-digit",
      minute: "2-digit",
    }
  );

}


function formatMoney(value: number) {

  return value.toLocaleString("ru-RU", {
    maximumFractionDigits: 2,
  }) + " сом";

}


export default function CalendarPage() {

  const [organizations, setOrganizations] =
    useState<Organization[]>([]);

  const [barbers, setBarbers] =
    useState<Barber[]>([]);

  const [bookings, setBookings] =
    useState<Booking[]>([]);

  const [organizationId, setOrganizationId] =
    useState("");

  const [barberId, setBarberId] =
    useState("");

  const [date, setDate] =
    useState("");

  const [status, setStatus] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");

  const [activeQuery, setActiveQuery] =
    useState("");


  const availableBarbers = barbers.filter(
    (barber) =>
      !organizationId ||
      barber.organization === Number(organizationId)
  );

  const confirmedCount = bookings.filter(
    (booking) => booking.status === "confirmed"
  ).length;

  const inProgressCount = bookings.filter(
    (booking) => booking.status === "in_progress"
  ).length;

  const completedCount = bookings.filter(
    (booking) => booking.status === "completed"
  ).length;

  const completedRevenue = bookings.filter(

    (booking) => booking.status === "completed"

  ).reduce(

    (total, booking) =>
      total + Number(booking.price),

    0

  );


  useEffect(() => {

    async function initialize() {

      try {

        const [
          organizationData,
          barberData,
          bookingData,
        ] = await Promise.all([

          getAll<Organization>(
            "/my-organizations/"
          ),

          getAll<Barber>(
            "/dashboard/barbers/"
          ),

          getAll<Booking>(
            "/dashboard/bookings/"
          ),

        ]);

        setOrganizations(organizationData);
        setBarbers(barberData);
        setBookings(bookingData);

      } catch (error) {

        setError(
          error instanceof Error
            ? error.message
            : "Не удалось загрузить записи."
        );

      } finally {

        setLoading(false);

      }

    }

    initialize();

  }, []);


  async function loadBookings(query: string) {

    setLoading(true);
    setError("");

    try {

      const path = query
        ? `/dashboard/bookings/?${query}`
        : "/dashboard/bookings/";

      const data = await getAll<Booking>(path);

      setBookings(data);

      setActiveQuery(query);

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Не удалось загрузить записи."
      );

    } finally {

      setLoading(false);

    }

  }


  async function applyFilters() {

    setMessage("");

    const params = new URLSearchParams();

    if (organizationId) {

      params.set(
        "organization",
        organizationId
      );

    }

    if (barberId) {

      params.set(
        "barber",
        barberId
      );

    }

    if (date) {

      params.set(
        "date",
        date
      );

    }

    if (status) {

      params.set(
        "status",
        status
      );

    }

    await loadBookings(params.toString());

  }


  async function resetFilters() {

    setOrganizationId("");
    setBarberId("");
    setDate("");
    setStatus("");
    setMessage("");

    await loadBookings("");

  }


  async function changeBookingStatus(

    id: number,

    action: string,

    confirmation: string

  ) {

    if (!window.confirm(confirmation)) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {

      await api(

        `/bookings/${id}/${action}/`,

        {
          method: "POST",
          body: JSON.stringify({}),
        }

      );

      setMessage("Статус записи обновлён.");

      await loadBookings(activeQuery);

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


  return (

    <main className="container section">

      <span className="eyebrow">
        УПРАВЛЕНИЕ БИЗНЕСОМ
      </span>

      <h2>Календарь записей</h2>

      <p className="muted">
        Управляйте посещениями клиентов
        и статусами обслуживания.
      </p>


      <section className={styles.stats}>

        <article>

          <span>Всего записей</span>

          <strong>{bookings.length}</strong>

        </article>

        <article>

          <span>Ожидают</span>

          <strong>{confirmedCount}</strong>

        </article>

        <article>

          <span>В процессе</span>

          <strong>{inProgressCount}</strong>

        </article>

        <article>

          <span>Завершено</span>

          <strong>{completedCount}</strong>

        </article>

        <article>

          <span>Сумма завершённых услуг</span>

          <strong className={styles.revenue}>

            {formatMoney(completedRevenue)}

          </strong>

        </article>

      </section>


      <section className={styles.panel}>

        <h3>Фильтры</h3>

        <div className={styles.filters}>

          <label>

            Организация

            <select

              value={organizationId}

              disabled={busy || loading}

              onChange={(event) => {

                setOrganizationId(event.target.value);

                setBarberId("");

              }}

            >

              <option value="">
                Все организации
              </option>

              {organizations.map((organization) => (

                <option
                  key={organization.id}
                  value={organization.id}
                >

                  {organization.name}

                </option>

              ))}

            </select>

          </label>


          <label>

            Мастер

            <select

              value={barberId}

              disabled={busy || loading}

              onChange={(event) =>
                setBarberId(event.target.value)
              }

            >

              <option value="">
                Все мастера
              </option>

              {availableBarbers.map((barber) => (

                <option
                  key={barber.id}
                  value={barber.id}
                >

                  {barber.display_name}

                </option>

              ))}

            </select>

          </label>


          <label>

            Дата

            <input

              type="date"

              value={date}

              disabled={busy || loading}

              onChange={(event) =>
                setDate(event.target.value)
              }

            />

          </label>


          <label>

            Статус

            <select

              value={status}

              disabled={busy || loading}

              onChange={(event) =>
                setStatus(event.target.value)
              }

            >

              <option value="">
                Все статусы
              </option>

              {Object.entries(statusNames).map(

                ([key, label]) => (

                  <option
                    value={key}
                    key={key}
                  >

                    {label}

                  </option>

                )

              )}

            </select>

          </label>

        </div>


        <div className={styles.actions}>

          <button

            disabled={loading || busy}

            onClick={applyFilters}

          >

            Применить фильтры

          </button>

          <button

            disabled={loading || busy}

            className={styles.secondary}

            onClick={resetFilters}

          >

            Сбросить

          </button>

        </div>

      </section>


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


      <section className={styles.panel}>

        <h3>Записи клиентов</h3>


        {loading && (

          <p>Загрузка записей...</p>

        )}


        {!loading &&
          !error &&
          bookings.length === 0 && (

            <div className={styles.empty}>

              <h3>Записей пока нет</h3>

              <p>
                Здесь будут отображаться
                бронирования ваших клиентов.
              </p>

            </div>

          )}


        {!loading && bookings.map((booking) => (

          <article

            key={booking.id}

            className={styles.booking}

          >

            <div className={styles.dateBlock}>

              <strong>

                {formatTime(booking.start)}

              </strong>

              <span>

                до {formatTime(booking.end)}

              </span>

              <span>

                {formatDate(booking.start)}

              </span>

            </div>


            <div className={styles.info}>

              <span className="eyebrow">

                ЗАПИСЬ #{booking.id}

              </span>

              <h3>{booking.client_name}</h3>

              <p>

                Телефон: {booking.client_phone || "Не указан"}

              </p>

              <p>

                Мастер: {booking.barber_name}

              </p>

              <p>

                Организация: {booking.organization_name}

              </p>

              <p>

                Услуга: {booking.service_name}

              </p>

              <p>

                Длительность: {booking.duration} мин.

              </p>

            </div>


            <div className={styles.bookingActions}>

              <span

                className={

                  styles[booking.status] ||
                  styles.unknown

                }

              >

                {statusNames[booking.status] ||
                  booking.status}

              </span>

              <strong className={styles.price}>

                {formatMoney(Number(booking.price))}

              </strong>


              {booking.status === "confirmed" && (

                <>

                  <button

                    disabled={busy}

                    onClick={() => changeBookingStatus(

                      booking.id,

                      "start_service",

                      "Начать обслуживание клиента?"

                    )}

                  >

                    Начать обслуживание

                  </button>

                  <button

                    disabled={busy}

                    className={styles.secondary}

                    onClick={() => changeBookingStatus(

                      booking.id,

                      "no_show",

                      "Отметить, что клиент не пришёл?"

                    )}

                  >

                    Клиент не пришёл

                  </button>

                  <button

                    disabled={busy}

                    className={styles.danger}

                    onClick={() => changeBookingStatus(

                      booking.id,

                      "cancel",

                      "Отменить запись клиента?"

                    )}

                  >

                    Отменить запись

                  </button>

                </>

              )}


              {booking.status === "in_progress" && (

                <button

                  disabled={busy}

                  onClick={() => changeBookingStatus(

                    booking.id,

                    "complete",

                    "Подтвердить завершение услуги?"

                  )}

                >

                  Завершить обслуживание

                </button>

              )}

            </div>

          </article>

        ))}

      </section>

    </main>

  );

}
