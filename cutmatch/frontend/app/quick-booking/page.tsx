
"use client";

import { useEffect, useState } from "react";

import type { FormEvent } from "react";

import Link from "next/link";

import { useRouter } from "next/navigation";

import { api } from "@/lib/api";

import styles from "./booking.module.css";


type Service = {

  id: number;

  name: string;

  price: string;

  duration: number;

  available_times: string[];

};


type Barber = {

  id: number;

  display_name: string;

  specialization: string;

  experience: number;

  organization_id: number;

  organization_name: string;

  district: string;

  address: string;

  image_url: string | null;

  nearest_time: string;

  services: Service[];

};


type Page<T> = {

  count: number;

  results: T[];

  next: string | null;

  previous: string | null;

};


type Filters = {

  date: string;

  time: string;

  service: string;

  district: string;

  search: string;

  duration: string;

};


type Selection = {

  barber: Barber;

  service: Service;

  time: string;

};


function getDate(offset = 0) {

  const value = new Date(

    Date.now() + offset * 86400000

  );

  const parts = new Intl.DateTimeFormat(

    "en-CA",

    {

      timeZone: "Asia/Bishkek",

      year: "numeric",

      month: "2-digit",

      day: "2-digit",

    }

  ).formatToParts(value);

  const get = (type: string) =>

    parts.find(

      (part) => part.type === type

    )?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;

}


function initialFilters(): Filters {

  return {

    date: getDate(),

    time: "",

    service: "",

    district: "",

    search: "",

    duration: "",

  };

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


function formatDate(value: string) {

  return new Date(value).toLocaleString(

    "ru-RU",

    {

      timeZone: "Asia/Bishkek",

      day: "numeric",

      month: "long",

      hour: "2-digit",

      minute: "2-digit",

    }

  );

}


function BarberCard({

  barber,

  onSelect,

  disabled,

}: {

  barber: Barber;

  onSelect: (selection: Selection) => void;

  disabled: boolean;

}) {

  const [serviceId, setServiceId] = useState(

    barber.services[0]?.id

  );

  const service = barber.services.find(

    (item) => item.id === serviceId

  ) || barber.services[0];

  const [imageError, setImageError] =

    useState(false);

  return (

    <article className={styles.card}>

      <div className={styles.barberInfo}>

        <div className={styles.avatar}>

          {barber.image_url && !imageError ? (

            <img

              src={barber.image_url}

              alt={barber.display_name}

              loading="lazy"

              onError={() => setImageError(true)}

            />

          ) : (

            barber.display_name

              .slice(0, 2)

              .toUpperCase()

          )}

        </div>


        <div className={styles.identity}>

          <span className={styles.available}>

            Есть свободное время

          </span>

          <h3>{barber.display_name}</h3>

          <p>{barber.specialization}</p>

          <Link

            href={`/organizations/${barber.organization_id}`}

            className={styles.link}

          >

            {barber.organization_name}

          </Link>

          <p>

            {[

              barber.district,

              barber.address,

            ].filter(Boolean).join(", ")}

          </p>

        </div>

      </div>


      <div className={styles.nearest}>

        <small>Ближайшее время</small>

        <strong>

          {formatTime(barber.nearest_time)}

        </strong>

      </div>


      <label className={styles.field}>

        Выберите услугу

        <select

          value={service?.id || ""}

          disabled={disabled}

          onChange={(event) =>

            setServiceId(

              Number(event.target.value)

            )

          }

        >

          {barber.services.map((item) => (

            <option

              key={item.id}

              value={item.id}

            >

              {item.name} — {item.price} сом

            </option>

          ))}

        </select>

      </label>


      {service && (

        <>

          <div className={styles.serviceInfo}>

            <span>

              {service.duration} минут

            </span>

            <strong>

              {Number(service.price)

                .toLocaleString("ru-RU")} сом

            </strong>

          </div>


          <h4 className={styles.timeHeading}>

            Доступное время

          </h4>

          <div className={styles.times}>

            {service.available_times.map((slot) => (

              <button

                type="button"

                key={slot}

                disabled={disabled}

                onClick={() => onSelect({

                  barber,

                  service,

                  time: slot,

                })}

              >

                {formatTime(slot)}

              </button>

            ))}

          </div>

        </>

      )}


      <Link

        className={styles.profileLink}

        href={`/barbers/${barber.id}`}

      >

        Посмотреть профиль мастера

      </Link>

    </article>

  );

}


export default function QuickBookingPage() {

  const router = useRouter();

  const [filters, setFilters] = useState<Filters>(

    initialFilters

  );

  const [appliedFilters, setAppliedFilters] =

    useState<Filters>(initialFilters);

  const [barbers, setBarbers] =

    useState<Barber[]>([]);

  const [selection, setSelection] =

    useState<Selection | null>(null);

  const [page, setPage] = useState(1);

  const [count, setCount] = useState(0);

  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [authorized, setAuthorized] =

    useState(false);

  const [authChecked, setAuthChecked] =

    useState(false);

  const [error, setError] = useState("");

  const [bookingError, setBookingError] =

    useState("");

  const [refresh, setRefresh] = useState(0);


  useEffect(() => {

    api("/auth/me/")

      .then(() => setAuthorized(true))

      .catch(() => setAuthorized(false))

      .finally(() => setAuthChecked(true));

  }, []);


  useEffect(() => {

    const controller = new AbortController();

    let active = true;

    async function load() {

      setLoading(true);

      setError("");

      const params = new URLSearchParams({

        page: String(page),

      });

      Object.entries(appliedFilters).forEach(

        ([key, value]) => {

          if (value.trim()) {

            params.set(key, value.trim());

          }

        }

      );

      try {

        const data = await api<Page<Barber>>(

          `/search/availability/?${params.toString()}`,

          {

            signal: controller.signal,

          }

        );

        if (!active) return;

        setBarbers(data.results);

        setCount(data.count);

        setHasNext(Boolean(data.next));

      } catch (error) {

        if (!active) return;

        setError(

          error instanceof Error

            ? error.message

            : "Не удалось получить свободное время."

        );

        setBarbers([]);

        setCount(0);

        setHasNext(false);

      } finally {

        if (active) setLoading(false);

      }

    }

    load();

    return () => {

      active = false;

      controller.abort();

    };

  }, [appliedFilters, page, refresh]);


  function updateFilter(

    key: keyof Filters,

    value: string

  ) {

    setFilters((previous) => ({

      ...previous,

      [key]: value,

    }));

  }


  function selectDate(offset: number) {

    const updated = {

      ...filters,

      date: getDate(offset),

    };

    setFilters(updated);

    setAppliedFilters(updated);

    setPage(1);

  }


  function applyFilters(

    event: FormEvent<HTMLFormElement>

  ) {

    event.preventDefault();

    setPage(1);

    setAppliedFilters({ ...filters });

  }


  function resetFilters() {

    const updated = initialFilters();

    setFilters(updated);

    setAppliedFilters(updated);

    setPage(1);

  }


  function openBooking(item: Selection) {

    setBookingError("");

    setSelection(item);

  }


  async function confirmBooking() {

    if (!selection || busy || !authorized) {

      return;

    }

    setBusy(true);

    setBookingError("");

    try {

      await api("/bookings/", {

        method: "POST",

        body: JSON.stringify({

          barber: selection.barber.id,

          service: selection.service.id,

          start: selection.time,

        }),

      });

      setSelection(null);

      router.push("/bookings");

    } catch (error) {

      setBookingError(

        error instanceof Error

          ? error.message

          : "Не удалось создать бронирование."

      );

      setRefresh((previous) => previous + 1);

    } finally {

      setBusy(false);

    }

  }


  return (

    <>

      


      <main className="container">

        <section className={styles.hero}>

          <span className="eyebrow">

            SMART AVAILABILITY

          </span>

          <h1>

            Свободный мастер.

            <br />

            <span>В удобное время.</span>

          </h1>

          <p>

            Выберите дату и услугу.

            CutMatch найдёт подходящих мастеров

            со свободным временем.

          </p>

        </section>


        <section className={styles.searchPanel}>

          <h2>Когда хотите записаться?</h2>

          <div className={styles.dateButtons}>

            <button

              type="button"

              disabled={loading || busy}

              className={

                filters.date === getDate()

                  ? styles.selectedDate

                  : styles.secondary

              }

              onClick={() => selectDate(0)}

            >

              Сегодня

            </button>

            <button

              type="button"

              disabled={loading || busy}

              className={

                filters.date === getDate(1)

                  ? styles.selectedDate

                  : styles.secondary

              }

              onClick={() => selectDate(1)}

            >

              Завтра

            </button>

          </div>


          <form

            className={styles.filters}

            onSubmit={applyFilters}

          >

            <label className={styles.field}>

              Дата посещения

              <input

                type="date"

                required

                min={getDate()}

                max={getDate(30)}

                value={filters.date}

                onChange={(event) =>

                  updateFilter(

                    "date",

                    event.target.value

                  )

                }

              />

            </label>


            <label className={styles.field}>

              Время начиная с

              <input

                type="time"

                step={900}

                value={filters.time}

                onChange={(event) =>

                  updateFilter(

                    "time",

                    event.target.value

                  )

                }

              />

            </label>


            <label className={styles.field}>

              Услуга

              <input

                placeholder="Например, стрижка"

                maxLength={150}

                value={filters.service}

                onChange={(event) =>

                  updateFilter(

                    "service",

                    event.target.value

                  )

                }

              />

            </label>


            <label className={styles.field}>

              Продолжительность

              <select

                value={filters.duration}

                onChange={(event) =>

                  updateFilter(

                    "duration",

                    event.target.value

                  )

                }

              >

                <option value="">Любая</option>

                <option value="15">15 минут</option>

                <option value="30">30 минут</option>

                <option value="45">45 минут</option>

                <option value="60">1 час</option>

                <option value="90">1,5 часа</option>

                <option value="120">2 часа</option>

              </select>

            </label>


            <label className={styles.field}>

              Район

              <select

                value={filters.district}

                onChange={(event) =>

                  updateFilter(

                    "district",

                    event.target.value

                  )

                }

              >

                <option value="">Все районы</option>

                <option value="Ленинский">

                  Ленинский

                </option>

                <option value="Октябрьский">

                  Октябрьский

                </option>

                <option value="Первомайский">

                  Первомайский

                </option>

                <option value="Свердловский">

                  Свердловский

                </option>

              </select>

            </label>


            <label className={styles.field}>

              Мастер или барбершоп

              <input

                placeholder="Имя или название"

                maxLength={150}

                value={filters.search}

                onChange={(event) =>

                  updateFilter(

                    "search",

                    event.target.value

                  )

                }

              />

            </label>


            <div className={styles.filterActions}>

              <button disabled={loading || busy}>

                {loading

                  ? "Поиск..."

                  : "Найти свободных мастеров"}

              </button>

              <button

                type="button"

                className={styles.secondary}

                onClick={resetFilters}

                disabled={busy}

              >

                Сбросить

              </button>

            </div>

          </form>

        </section>


        <section className={styles.results}>

          <div className={styles.resultsHeading}>

            <div>

              <h2>Свободные мастера</h2>

              <p className="muted">

                Найдено: {count}

                {" · "}

                {appliedFilters.date}

              </p>

            </div>

            <button

              className={styles.secondary}

              disabled={loading || busy}

              onClick={() =>

                setRefresh((previous) => previous + 1)

              }

            >

              Обновить время

            </button>

          </div>


          {error && (

            <div className="auth-error" role="alert">

              {error}

            </div>

          )}


          {loading ? (

            <p className={styles.loading}>

              Проверяем расписания мастеров...

            </p>

          ) : barbers.length === 0 && !error ? (

            <div className={styles.empty}>

              <h3>Свободных мастеров не найдено</h3>

              <p>

                Выберите другую дату, время

                или измените условия поиска.

              </p>

              <button onClick={resetFilters}>

                Сбросить фильтры

              </button>

            </div>

          ) : (

            <div className={styles.grid}>

              {barbers.map((barber) => (

                <BarberCard

                  key={barber.id}

                  barber={barber}

                  disabled={busy || !authChecked}

                  onSelect={openBooking}

                />

              ))}

            </div>

          )}


          {!loading && (page > 1 || hasNext) && (

            <div className={styles.pagination}>

              <button

                disabled={page <= 1}

                onClick={() =>

                  setPage((previous) => previous - 1)

                }

              >

                Назад

              </button>

              <span>Страница {page}</span>

              <button

                disabled={!hasNext}

                onClick={() =>

                  setPage((previous) => previous + 1)

                }

              >

                Далее

              </button>

            </div>

          )}

        </section>

      </main>


      {selection && (

        <div className={styles.overlay}>

          <section

            className={styles.modal}

            role="dialog"

            aria-modal="true"

            aria-labelledby="booking-title"

          >

            <span className="eyebrow">

              QUICK BOOKING

            </span>

            <h2 id="booking-title">

              Подтверждение записи

            </h2>


            <div className={styles.summary}>

              <div>

                <span>Мастер</span>

                <strong>

                  {selection.barber.display_name}

                </strong>

              </div>

              <div>

                <span>Организация</span>

                <strong>

                  {selection.barber.organization_name}

                </strong>

              </div>

              <div>

                <span>Услуга</span>

                <strong>

                  {selection.service.name}

                </strong>

              </div>

              <div>

                <span>Дата и время</span>

                <strong>

                  {formatDate(selection.time)}

                </strong>

              </div>

              <div>

                <span>Продолжительность</span>

                <strong>

                  {selection.service.duration} минут

                </strong>

              </div>

              <div>

                <span>Стоимость</span>

                <strong>

                  {selection.service.price} сом

                </strong>

              </div>

            </div>


            {bookingError && (

              <div className="auth-error" role="alert">

                {bookingError}

              </div>

            )}


            {!authorized ? (

              <>

                <p className="muted">

                  Для оформления записи

                  войдите в аккаунт.

                </p>

                <Link

                  href="/login"

                  className="primary-link"

                >

                  Войти

                </Link>

              </>

            ) : (

              <button

                disabled={busy}

                onClick={confirmBooking}

              >

                {busy

                  ? "Бронирование..."

                  : "Подтвердить запись"}

              </button>

            )}


            <button

              type="button"

              disabled={busy}

              className={styles.secondary}

              onClick={() => setSelection(null)}

            >

              Закрыть

            </button>


            <small className="muted">

              Время окончательно закрепляется

              после подтверждения бронирования сервером.

            </small>

          </section>

        </div>

      )}


      

    </>

  );

}
