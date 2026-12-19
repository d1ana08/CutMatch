
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

import { api } from "@/lib/api";
import styles from "./barber.module.css";

type Barber = {
  id: number;
  organization: number;
  organization_name: string;
  organization_status: string;
  display_name: string;
  specialization: string;
  description: string;
  photo_url: string;
  experience: number;
  is_active: boolean;
};

type Booking = {
  id: number;
  client_name: string;
  client_phone: string;
  service_name: string;
  start: string;
  end: string;
  price: string;
  duration: number;
  status: string;
};

type Service = {
  id: number;
  name: string;
  description: string;
  price: string;
  duration: number;
};

type Schedule = {
  id: number;
  weekday: number;
  start_time: string;
  end_time: string;
  is_working: boolean;
};

type TimeOff = {
  id: number;
  start: string;
  end: string;
  reason: string;
};

type Page<T> = {
  results: T[];
  next: string | null;
};

type Tab = "bookings" | "schedule" | "services" | "profile";

const days = [
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
  "Воскресенье",
];

const statusNames: Record<string, string> = {
  confirmed: "Подтверждено",
  in_progress: "В процессе",
  completed: "Завершено",
  cancelled: "Отменено",
  no_show: "Неявка",
};

async function getAll<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  const separator = path.includes("?") ? "&" : "?";

  let page = 1;

  while (true) {
    const data = await api<Page<T>>(
      `${path}${separator}page=${page}`
    );

    items.push(...data.results);

    if (!data.next) {
      return items;
    }

    page++;
  }
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("ru-RU", {
    timeZone: "Asia/Bishkek",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMoney(value: number) {
  return value.toLocaleString("ru-RU", {
    maximumFractionDigits: 2,
  }) + " сом";
}

export default function BarberDashboard() {
  const [profiles, setProfiles] = useState<Barber[]>([]);
  const [barberId, setBarberId] = useState("");

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [timeOffs, setTimeOffs] = useState<TimeOff[]>([]);

  const [tab, setTab] = useState<Tab>("bookings");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("");

  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const profile = profiles.find(
    (item) => item.id === Number(barberId)
  );

  useEffect(() => {
    let active = true;

    getAll<Barber>("/barber/profiles/")
      .then((data) => {
        if (!active) return;

        setProfiles(data);

        if (data.length > 0) {
          setBarberId(String(data[0].id));
        }
      })
      .catch((error) => {
        if (active) {
          setError(error.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!barberId) return;

    let active = true;

    setDataLoading(true);
    setError("");
    setBookings([]);
    setServices([]);
    setSchedules([]);
    setTimeOffs([]);

    async function load() {
      try {
        const [
          bookingData,
          serviceData,
          scheduleData,
          timeOffData,
        ] = await Promise.all([
          getAll<Booking>(
            `/barber/bookings/?barber=${barberId}`
          ),

          getAll<Service>(
            `/barber/services/?barber=${barberId}`
          ),

          getAll<Schedule>(
            `/barber/schedules/?barber=${barberId}`
          ),

          getAll<TimeOff>(
            `/barber/time-offs/?barber=${barberId}`
          ),
        ]);

        if (!active) return;

        setBookings(bookingData);
        setServices(serviceData);
        setSchedules(scheduleData);
        setTimeOffs(timeOffData);

      } catch (error) {
        if (active) {
          setError(
            error instanceof Error
              ? error.message
              : "Не удалось загрузить данные."
          );
        }
      } finally {
        if (active) {
          setDataLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [barberId]);

  async function refreshBookings() {
    const data = await getAll<Booking>(
      `/barber/bookings/?barber=${barberId}`
    );

    setBookings(data);
  }

  async function changeStatus(
    id: number,
    action: "start_service" | "complete" | "no_show"
  ) {
    if (!window.confirm("Изменить статус записи?")) {
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await api(`/bookings/${id}/${action}/`, {
        method: "POST",
        body: JSON.stringify({}),
      });

      await refreshBookings();

      setMessage("Статус записи обновлён.");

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

  async function saveProfile(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!profile) return;

    const data = new FormData(event.currentTarget);

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const updated = await api<Barber>(
        `/barber/profiles/${profile.id}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            display_name: String(data.get("display_name")),
            specialization: String(data.get("specialization")),
            experience: Number(data.get("experience")),
            description: String(data.get("description")),
            photo_url: String(data.get("photo_url")),
          }),
        }
      );

      setProfiles((previous) =>
        previous.map((item) =>
          item.id === updated.id ? updated : item
        )
      );

      setMessage("Профиль успешно обновлён.");

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Не удалось сохранить профиль."
      );
    } finally {
      setBusy(false);
    }
  }

  const confirmed = bookings.filter(
    (item) => item.status === "confirmed"
  );

  const completed = bookings.filter(
    (item) => item.status === "completed"
  );

  const inProgress = bookings.filter(
    (item) => item.status === "in_progress"
  );

  const completedAmount = completed.reduce(
    (total, item) => total + Number(item.price),
    0
  );

  const visibleBookings = bookings.filter((item) => {
    if (status && item.status !== status) {
      return false;
    }

    if (date) {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Bishkek",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date(item.start));

      const get = (type: string) =>
        parts.find((part) => part.type === type)?.value;

      const localDate =
        `${get("year")}-${get("month")}-${get("day")}`;

      if (localDate !== date) {
        return false;
      }
    }

    return true;
  });

  return (
    <div className={styles.dashboard} data-cutmatch-workspace>

      <aside className={styles.sidebar} data-workspace-sidebar>

        <Link href="/" className="logo">
          CUT<span>MATCH.</span>
        </Link>

        <p className={styles.subtitle}>
          BARBER WORKSPACE
        </p>

        {profile && (
          <div className={styles.account}>

            <div className={styles.avatar}>
              {profile.display_name.charAt(0).toUpperCase()}
            </div>

            <strong>{profile.display_name}</strong>

            <p>{profile.organization_name}</p>

          </div>
        )}

        <nav className={styles.menu}>

          {([
            ["bookings", "Мои записи"],
            ["schedule", "Расписание"],
            ["services", "Мои услуги"],
            ["profile", "Профиль мастера"],
          ] as [Tab, string][]).map(([key, label]) => (

            <button
              key={key}
              disabled={busy}
              className={
                tab === key ? styles.active : styles.navButton
              }
              onClick={() => setTab(key)}
            >
              {label}
            </button>

          ))}

          <Link href="/invitations">
            Приглашения
          </Link>

          <Link href="/profile">
            Личный кабинет
          </Link>

          <Link href="/">
            На главную
          </Link>

        </nav>

      </aside>


      <main className={styles.main}>

        <span className="eyebrow">
          РАБОЧИЙ КАБИНЕТ
        </span>

        <h2>Кабинет мастера</h2>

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

          <p>Загрузка кабинета...</p>

        ) : !profile ? (

          <section className={styles.panel}>

            <h3>Нет активного профиля мастера</h3>

            <p>
              Примите приглашение от владельца
              барбершопа или создайте собственный бизнес.
            </p>

            <div className={styles.actions}>

              <Link
                href="/invitations"
                className="primary-link"
              >
                Приглашения
              </Link>

              <Link
                href="/dashboard"
                className="primary-link"
              >
                Мой бизнес
              </Link>

            </div>

          </section>

        ) : (

          <>

            <section className={styles.panel}>

              <label className={styles.field}>

                Рабочий профиль

                <select
                  value={barberId}
                  disabled={busy}
                  onChange={(event) => {
                    setBarberId(event.target.value);
                    setMessage("");
                  }}
                >

                  {profiles.map((item) => (

                    <option
                      key={item.id}
                      value={item.id}
                    >
                      {item.display_name} — {item.organization_name}
                    </option>

                  ))}

                </select>

              </label>

              {profile.organization_status === "pending" && (
                <p className={styles.notice}>
                  Организация находится на модерации.
                </p>
              )}

            </section>


            {dataLoading ? (

              <p>Загрузка рабочих данных...</p>

            ) : (

              <>

                <section className={styles.stats}>

                  <article>
                    <span>Всего записей</span>
                    <strong>{bookings.length}</strong>
                  </article>

                  <article>
                    <span>Ожидают</span>
                    <strong>{confirmed.length}</strong>
                  </article>

                  <article>
                    <span>В процессе</span>
                    <strong>{inProgress.length}</strong>
                  </article>

                  <article>
                    <span>Завершено</span>
                    <strong>{completed.length}</strong>
                  </article>

                  <article>
                    <span>Стоимость выполненных услуг</span>
                    <strong className={styles.amount}>
                      {formatMoney(completedAmount)}
                    </strong>
                  </article>

                </section>


                {tab === "bookings" && (

                  <section className={styles.panel}>

                    <h3>Мои записи</h3>

                    <div className={styles.filters}>

                      <label>
                        Дата

                        <input
                          type="date"
                          value={date}
                          onChange={(event) =>
                            setDate(event.target.value)
                          }
                        />
                      </label>

                      <label>
                        Статус

                        <select
                          value={status}
                          onChange={(event) =>
                            setStatus(event.target.value)
                          }
                        >
                          <option value="">
                            Все статусы
                          </option>

                          {Object.entries(statusNames).map(
                            ([key, name]) => (
                              <option key={key} value={key}>
                                {name}
                              </option>
                            )
                          )}

                        </select>
                      </label>

                      <button
                        className={styles.secondary}
                        onClick={() => {
                          setDate("");
                          setStatus("");
                        }}
                      >
                        Сбросить
                      </button>

                    </div>

                    {visibleBookings.length === 0 && (
                      <div className={styles.empty}>
                        Записей пока нет.
                      </div>
                    )}

                    {visibleBookings.map((booking) => (

                      <article
                        className={styles.item}
                        key={booking.id}
                      >

                        <div>

                          <span className="eyebrow">
                            ЗАПИСЬ #{booking.id}
                          </span>

                          <h3>{booking.client_name}</h3>

                          <p>{booking.client_phone || "Телефон не указан"}</p>

                          <p>{booking.service_name}</p>

                          <p>{formatDate(booking.start)}</p>

                          <p>
                            {booking.duration} мин. ·
                            {" "}
                            {booking.price} сом
                          </p>

                        </div>

                        <div className={styles.bookingActions}>

                          <span className={
                            styles[booking.status] || styles.unknown
                          }>
                            {statusNames[booking.status] || booking.status}
                          </span>

                          {booking.status === "confirmed" && (

                            <>

                              <button
                                disabled={busy}
                                onClick={() =>
                                  changeStatus(
                                    booking.id,
                                    "start_service"
                                  )
                                }
                              >
                                Начать обслуживание
                              </button>

                              <button
                                disabled={
                                  busy ||
                                  Date.now() < new Date(booking.start).getTime()
                                }
                                className={styles.danger}
                                onClick={() =>
                                  changeStatus(
                                    booking.id,
                                    "no_show"
                                  )
                                }
                              >
                                Клиент не пришёл
                              </button>

                            </>

                          )}

                          {booking.status === "in_progress" && (

                            <button
                              disabled={busy}
                              onClick={() =>
                                changeStatus(
                                  booking.id,
                                  "complete"
                                )
                              }
                            >
                              Завершить обслуживание
                            </button>

                          )}

                        </div>

                      </article>

                    ))}

                  </section>

                )}


                {tab === "schedule" && (

                  <>

                    <section className={styles.panel}>

                      <h3>Рабочая неделя</h3>

                      <div className={styles.week}>

                        {days.map((day, index) => {

                          const schedule = schedules.find(
                            (item) => item.weekday === index
                          );

                          return (

                            <article
                              key={day}
                              className={
                                schedule?.is_working
                                  ? styles.workingDay
                                  : styles.dayOff
                              }
                            >

                              <strong>{day}</strong>

                              <p>
                                {schedule?.is_working
                                  ? `${schedule.start_time.slice(0, 5)} — ${schedule.end_time.slice(0, 5)}`
                                  : "Выходной"}
                              </p>

                            </article>

                          );

                        })}

                      </div>

                    </section>


                    <section className={styles.panel}>

                      <h3>Перерывы и отсутствия</h3>

                      {timeOffs.length === 0 && (
                        <p>Нет запланированных отсутствий.</p>
                      )}

                      {timeOffs.map((item) => (

                        <article
                          className={styles.item}
                          key={item.id}
                        >

                          <div>

                            <strong>
                              {item.reason || "Отсутствие"}
                            </strong>

                            <p>Начало: {formatDate(item.start)}</p>

                            <p>Конец: {formatDate(item.end)}</p>

                          </div>

                        </article>

                      ))}

                    </section>

                  </>

                )}


                {tab === "services" && (

                  <section className={styles.panel}>

                    <h3>Мои услуги</h3>

                    {services.length === 0 && (
                      <div className={styles.empty}>
                        Владелец ещё не назначил услуги.
                      </div>
                    )}

                    {services.map((service) => (

                      <article
                        className={styles.item}
                        key={service.id}
                      >

                        <div>

                          <strong>{service.name}</strong>

                          <p>{service.description}</p>

                          <p>{service.duration} минут</p>

                        </div>

                        <strong className={styles.price}>
                          {service.price} сом
                        </strong>

                      </article>

                    ))}

                  </section>

                )}


                {tab === "profile" && (

                  <section className={styles.panel}>

                    <h3>Редактирование профиля</h3>

                    <form
                      key={profile.id}
                      className={styles.form}
                      onSubmit={saveProfile}
                    >

                      <label>
                        Имя мастера

                        <input
                          required
                          name="display_name"
                          defaultValue={profile.display_name}
                        />
                      </label>

                      <label>
                        Специализация

                        <input
                          name="specialization"
                          defaultValue={profile.specialization}
                        />
                      </label>

                      <label>
                        Опыт работы

                        <input
                          name="experience"
                          type="number"
                          min={0}
                          max={80}
                          required
                          defaultValue={profile.experience}
                        />
                      </label>

                      <label>
                        Ссылка на фотографию

                        <input
                          name="photo_url"
                          type="url"
                          defaultValue={profile.photo_url || ""}
                        />
                      </label>

                      <label>
                        Описание

                        <textarea
                          name="description"
                          rows={5}
                          defaultValue={profile.description}
                        />
                      </label>

                      <button disabled={busy}>
                        {busy
                          ? "Сохранение..."
                          : "Сохранить профиль"}
                      </button>

                    </form>

                  </section>

                )}

              </>

            )}

          </>

        )}

      </main>

    </div>
  );
}
