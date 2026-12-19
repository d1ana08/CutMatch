
"use client";

import { useEffect, useState } from "react";

import type { FormEvent } from "react";

import Link from "next/link";

import { api } from "@/lib/api";

import styles from "./analytics.module.css";


type Organization = {
  id: number;
  name: string;
  status: string;
};


type Page<T> = {
  results: T[];
  next: string | null;
};


type Summary = {
  total_bookings: number;
  confirmed: number;
  in_progress: number;
  completed: number;
  cancelled: number;
  no_show: number;
  turnover: string;
  average_check: string;
  unique_clients: number;
  repeat_clients: number;
  repeat_rate: number;
  cancellation_rate: number;
  completion_rate: number;
};


type DailyStat = {
  date: string;
  bookings_count: number;
  completed: number;
  cancelled: number;
  turnover: string;
};


type ServiceStat = {
  id: number;
  name: string;
  bookings_count: number;
  turnover: string;
  share: number;
};


type BarberStat = {
  id: number;
  name: string;
  total: number;
  completed: number;
  cancelled: number;
  no_show: number;
  clients: number;
  turnover: string;
  average_check: string;
  completed_minutes: number;
  completion_rate: number;
};


type Analytics = {

  organization: {
    id: number;
    name: string;
  };

  period: {
    date_from: string;
    date_to: string;
    days: number;
  };

  summary: Summary;

  daily: DailyStat[];

  popular_services: ServiceStat[];

  barbers: BarberStat[];

};


type Period = {
  date_from: string;
  date_to: string;
};


type ChartMetric =
  | "turnover"
  | "bookings_count"
  | "completed";


function getDate(offset = 0) {

  const date = new Date(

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

  ).formatToParts(date);

  const get = (type: string) =>

    parts.find(

      (part) => part.type === type

    )?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;

}


function formatMoney(value: string | number) {

  return Number(value).toLocaleString(

    "ru-RU",

    {

      minimumFractionDigits: 0,

      maximumFractionDigits: 2,

    }

  ) + " сом";

}


function formatNumber(value: number) {

  return value.toLocaleString("ru-RU");

}


function shortDate(value: string) {

  return new Date(

    `${value}T12:00:00+06:00`

  ).toLocaleDateString(

    "ru-RU",

    {

      timeZone: "Asia/Bishkek",

      day: "2-digit",

      month: "2-digit",

    }

  );

}


async function getOrganizations() {

  const result: Organization[] = [];

  let page = 1;

  while (true) {

    const data = await api<Page<Organization>>(

      `/my-organizations/?page=${page}`

    );

    result.push(...data.results);

    if (!data.next) {

      return result.filter(

        (item) => item.status !== "blocked"

      );

    }

    page++;

  }

}


function MetricCard({

  label,

  value,

  description,

}: {

  label: string;

  value: string | number;

  description: string;

}) {

  return (

    <article className={styles.metricCard}>

      <span>{label}</span>

      <strong>{value}</strong>

      <small>{description}</small>

    </article>

  );

}


function DailyChart({

  data,

}: {

  data: DailyStat[];

}) {

  const [metric, setMetric] =

    useState<ChartMetric>("turnover");


  const [hovered, setHovered] =

    useState<number | null>(null);


  const width = 760;

  const height = 270;

  const left = 65;

  const right = 20;

  const top = 25;

  const bottom = 35;

  const plotWidth = width - left - right;

  const plotHeight = height - top - bottom;


  const values = data.map(

    (item) => Number(item[metric])

  );

  const maxValue = Math.max(

    1,

    ...values

  );


  const points = values.map(

    (value, index) => ({

      x: left + (

        data.length > 1

          ? index / (data.length - 1) * plotWidth

          : plotWidth / 2

      ),

      y: top + plotHeight -

        value / maxValue * plotHeight,

    })

  );


  const line = points.map(

    (point, index) =>

      `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`

  ).join(" ");


  const area = points.length > 0

    ? `${line} L ${points[points.length - 1].x} ${top + plotHeight} L ${points[0].x} ${top + plotHeight} Z`

    : "";


  const total = values.reduce(

    (sum, value) => sum + value,

    0

  );


  const selected = hovered === null

    ? null

    : data[hovered];


  const labelStep = Math.max(

    1,

    Math.ceil(data.length / 7)

  );


  return (

    <section className={styles.panel}>

      <div className={styles.panelHeading}>

        <div>

          <h3>Динамика бизнеса</h3>

          <p>Показатели по дням</p>

        </div>


        <select

          aria-label="Показатель графика"

          value={metric}

          onChange={(event) => {

            setMetric(

              event.target.value as ChartMetric

            );

            setHovered(null);

          }}

        >

          <option value="turnover">

            Оборот

          </option>

          <option value="bookings_count">

            Все записи

          </option>

          <option value="completed">

            Завершённые записи

          </option>

        </select>

      </div>


      <div className={styles.chartTotal}>

        <strong>

          {metric === "turnover"

            ? formatMoney(total)

            : formatNumber(total)}

        </strong>

        <span>За выбранный период</span>

      </div>


      <div className={styles.chartWrapper}>

        <svg

          viewBox={`0 0 ${width} ${height}`}

          className={styles.chart}

          role="img"

          aria-label="График динамики бизнеса"

          onMouseLeave={() => setHovered(null)}

        >

          <defs>

            <linearGradient

              id="analyticsGradient"

              x1="0"

              y1="0"

              x2="0"

              y2="1"

            >

              <stop

                offset="0%"

                stopColor="var(--primary)"

                stopOpacity="0.24"

              />

              <stop

                offset="100%"

                stopColor="var(--primary)"

                stopOpacity="0.01"

              />

            </linearGradient>

          </defs>


          {Array.from({ length: 5 }).map(

            (_, index) => {

              const y = top + index / 4 * plotHeight;

              const value = maxValue * (1 - index / 4);

              return (

                <g key={index}>

                  <line

                    x1={left}

                    x2={width - right}

                    y1={y}

                    y2={y}

                    stroke="var(--border)"

                    strokeDasharray="4 4"

                  />

                  <text

                    x={left - 10}

                    y={y + 4}

                    textAnchor="end"

                    fontSize="11"

                    fill="var(--muted)"

                  >

                    {Math.round(value).toLocaleString("ru-RU")}

                  </text>

                </g>

              );

            }

          )}


          <path

            d={area}

            fill="url(#analyticsGradient)"

          />


          <path

            d={line}

            fill="none"

            stroke="var(--primary)"

            strokeWidth="2.5"

            strokeLinejoin="round"

            strokeLinecap="round"

          />


          {points.map((point, index) => (

            <g key={data[index].date}>

              {(data.length <= 31 || hovered === index) && (

                <circle

                  cx={point.x}

                  cy={point.y}

                  r={hovered === index ? 5 : 3}

                  fill="var(--primary)"

                  stroke="var(--surface)"

                  strokeWidth="1.5"

                />

              )}


              <circle

                cx={point.x}

                cy={point.y}

                r="9"

                fill="transparent"

                onMouseEnter={() => setHovered(index)}

              />


              {(

                index % labelStep === 0 ||

                index === data.length - 1

              ) && (

                <text

                  x={point.x}

                  y={height - 10}

                  textAnchor="middle"

                  fontSize="10"

                  fill="var(--muted)"

                >

                  {shortDate(data[index].date)}

                </text>

              )}

            </g>

          ))}

        </svg>

      </div>


      <div className={styles.chartHint}>

        {selected ? (

          <>

            {shortDate(selected.date)}

            {" — "}

            {metric === "turnover"

              ? formatMoney(selected.turnover)

              : formatNumber(Number(selected[metric]))}

          </>

        ) : (

          "Наведите курсор на точку графика."

        )}

      </div>

    </section>

  );

}


function BookingStatuses({

  summary,

}: {

  summary: Summary;

}) {

  const statuses = [

    {
      name: "Завершённые",
      count: summary.completed,
      color: "var(--success)",
    },

    {
      name: "Подтверждённые",
      count: summary.confirmed,
      color: "var(--info)",
    },

    {
      name: "В процессе",
      count: summary.in_progress,
      color: "var(--warning)",
    },

    {
      name: "Отменённые",
      count: summary.cancelled,
      color: "var(--danger)",
    },

    {
      name: "Неявки",
      count: summary.no_show,
      color: "var(--neutral)",
    },

  ];


  return (

    <section className={styles.panel}>

      <h3>Статусы бронирований</h3>

      <p className={styles.panelDescription}>

        Всего: {summary.total_bookings}

      </p>


      <div className={styles.statusBar}>

        {statuses.map((item) => (

          <div

            key={item.name}

            title={`${item.name}: ${item.count}`}

            style={{

              width: `${

                summary.total_bookings

                  ? item.count /

                    summary.total_bookings * 100

                  : 0

              }%`,

              background: item.color,

            }}

          />

        ))}

      </div>


      <div className={styles.statusList}>

        {statuses.map((item) => (

          <div

            className={styles.statusRow}

            key={item.name}

          >

            <span

              className={styles.statusDot}

              style={{

                background: item.color,

              }}

            />

            <span>{item.name}</span>

            <strong>{item.count}</strong>

          </div>

        ))}

      </div>

    </section>

  );

}


function PopularServices({

  data,

}: {

  data: ServiceStat[];

}) {

  return (

    <section className={styles.panel}>

      <h3>Популярные услуги</h3>

      <p className={styles.panelDescription}>

        По количеству выполненных записей

      </p>


      {data.length === 0 ? (

        <p className={styles.empty}>

          Нет завершённых услуг за этот период.

        </p>

      ) : (

        <div className={styles.servicesList}>

          {data.map((item, index) => (

            <article

              key={item.id}

              className={styles.serviceRow}

            >

              <div className={styles.serviceHeading}>

                <span className={styles.rank}>

                  {String(index + 1).padStart(2, "0")}

                </span>

                <div>

                  <strong>{item.name}</strong>

                  <small>

                    {item.bookings_count} записей

                  </small>

                </div>

                <strong>

                  {formatMoney(item.turnover)}

                </strong>

              </div>

              <div className={styles.track}>

                <div

                  style={{

                    width: `${Math.min(100, item.share)}%`,

                  }}

                />

              </div>

              <small className={styles.share}>

                {item.share}% завершённых записей

              </small>

            </article>

          ))}

        </div>

      )}

    </section>

  );

}


function BarberTable({

  data,

}: {

  data: BarberStat[];

}) {

  return (

    <section className={styles.panel}>

      <div className={styles.panelHeading}>

        <div>

          <h3>Эффективность мастеров</h3>

          <p>

            Индивидуальная статистика сотрудников

          </p>

        </div>

        <span className={styles.tableCount}>

          Мастеров: {data.length}

        </span>

      </div>


      {data.length === 0 ? (

        <p className={styles.empty}>

          Нет записей мастеров за этот период.

        </p>

      ) : (

        <div className={styles.tableWrapper}>

          <table className={styles.table}>

            <thead>

              <tr>

                <th>Мастер</th>

                <th>Записей</th>

                <th>Выполнено</th>

                <th>Клиентов</th>

                <th>Отменено</th>

                <th>Часов услуг</th>

                <th>Средний чек</th>

                <th>Оборот</th>

              </tr>

            </thead>

            <tbody>

              {data.map((item) => (

                <tr key={item.id}>

                  <td>

                    <div className={styles.barberName}>

                      <div className={styles.avatar}>

                        {item.name.slice(0, 2).toUpperCase()}

                      </div>

                      <strong>{item.name}</strong>

                    </div>

                  </td>

                  <td>{item.total}</td>

                  <td>{item.completed}</td>

                  <td>{item.clients}</td>

                  <td>{item.cancelled}</td>

                  <td>

                    {(item.completed_minutes / 60).toFixed(1)}

                  </td>

                  <td>

                    {formatMoney(item.average_check)}

                  </td>

                  <td className={styles.moneyCell}>

                    {formatMoney(item.turnover)}

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      )}

    </section>

  );

}


export default function AnalyticsPage() {

  const [organizations, setOrganizations] =

    useState<Organization[]>([]);


  const [organizationId, setOrganizationId] =

    useState("");


  const [period, setPeriod] = useState<Period>({

    date_from: "",

    date_to: "",

  });


  const [appliedPeriod, setAppliedPeriod] =

    useState<Period | null>(null);


  const [selectedDays, setSelectedDays] =

    useState<number | null>(30);


  const [today, setToday] = useState("");


  const [data, setData] =

    useState<Analytics | null>(null);


  const [initialLoading, setInitialLoading] =

    useState(true);


  const [loading, setLoading] = useState(false);


  const [error, setError] = useState("");


  const [refresh, setRefresh] = useState(0);


  useEffect(() => {

    let active = true;

    const currentDate = getDate();

    const initialPeriod = {

      date_from: getDate(-29),

      date_to: currentDate,

    };

    setToday(currentDate);

    setPeriod(initialPeriod);

    setAppliedPeriod(initialPeriod);


    getOrganizations()

      .then((items) => {

        if (!active) return;

        setOrganizations(items);

        if (items[0]) {

          setOrganizationId(

            String(items[0].id)

          );

        }

      })

      .catch((error) => {

        if (!active) return;

        setError(error.message);

      })

      .finally(() => {

        if (active) {

          setInitialLoading(false);

        }

      });

    return () => {

      active = false;

    };

  }, []);


  useEffect(() => {

    if (!organizationId || !appliedPeriod) {

      return;

    }

    let active = true;

    const controller = new AbortController();


    async function load() {

      if (!appliedPeriod) return;

      setLoading(true);

      setData(null);

      setError("");

      const params = new URLSearchParams({

        organization: organizationId,

        date_from: appliedPeriod.date_from,

        date_to: appliedPeriod.date_to,

      });

      try {

        const result = await api<Analytics>(

          `/dashboard/analytics/?${params.toString()}`,

          {

            signal: controller.signal,

          }

        );

        if (active) {

          setData(result);

        }

      } catch (error) {

        if (!active) return;

        setError(

          error instanceof Error

            ? error.message

            : "Не удалось загрузить аналитику."

        );

      } finally {

        if (active) {

          setLoading(false);

        }

      }

    }

    load();

    return () => {

      active = false;

      controller.abort();

    };

  }, [organizationId, appliedPeriod, refresh]);


  function selectPeriod(days: number) {

    const updated = {

      date_from: getDate(-(days - 1)),

      date_to: getDate(),

    };

    setSelectedDays(days);

    setPeriod(updated);

    setAppliedPeriod(updated);

  }


  function applyPeriod(

    event: FormEvent<HTMLFormElement>

  ) {

    event.preventDefault();

    if (period.date_from > period.date_to) {

      setError("Проверьте выбранный период.");

      return;

    }

    setSelectedDays(null);

    setAppliedPeriod({ ...period });

  }


  return (

    <main className="container section">

      <div className={styles.heading}>

        <div>

          <span className="eyebrow">

            BUSINESS INTELLIGENCE

          </span>

          <h1>Аналитика бизнеса</h1>

          <p>

            Контролируйте показатели своей организации.

          </p>

        </div>

        <button

          className={styles.secondary}

          disabled={loading || !organizationId}

          onClick={() =>

            setRefresh((previous) => previous + 1)

          }

        >

          Обновить данные

        </button>

      </div>


      {error && (

        <div className="auth-error" role="alert">

          {error}

        </div>

      )}


      {initialLoading ? (

        <p>Загрузка организаций...</p>

      ) : organizations.length === 0 ? (

        <section className={styles.panel}>

          <h3>Нет доступных организаций</h3>

          <p className={styles.panelDescription}>

            Для просмотра аналитики необходима организация.

          </p>

          <Link

            href="/dashboard"

            className="primary-link"

          >

            Мои организации

          </Link>

        </section>

      ) : (

        <>

          <section className={styles.filterPanel}>

            <label className={styles.field}>

              Организация

              <select

                value={organizationId}

                onChange={(event) =>

                  setOrganizationId(event.target.value)

                }

              >

                {organizations.map((item) => (

                  <option

                    key={item.id}

                    value={item.id}

                  >

                    {item.name}

                  </option>

                ))}

              </select>

            </label>


            <div className={styles.periodButtons}>

              {[

                [1, "Сегодня"],

                [7, "7 дней"],

                [30, "30 дней"],

                [90, "90 дней"],

              ].map(([days, label]) => (

                <button

                  key={days}

                  type="button"

                  className={

                    selectedDays === days

                      ? styles.activePeriod

                      : styles.secondary

                  }

                  onClick={() =>

                    selectPeriod(Number(days))

                  }

                >

                  {label}

                </button>

              ))}

            </div>


            <form

              className={styles.dateForm}

              onSubmit={applyPeriod}

            >

              <label className={styles.field}>

                Начало периода

                <input

                  type="date"

                  required

                  max={today}

                  value={period.date_from}

                  onChange={(event) =>

                    setPeriod((previous) => ({

                      ...previous,

                      date_from: event.target.value,

                    }))

                  }

                />

              </label>


              <label className={styles.field}>

                Конец периода

                <input

                  type="date"

                  required

                  max={today}

                  min={period.date_from}

                  value={period.date_to}

                  onChange={(event) =>

                    setPeriod((previous) => ({

                      ...previous,

                      date_to: event.target.value,

                    }))

                  }

                />

              </label>


              <button disabled={loading}>

                Применить

              </button>

            </form>

          </section>


          {loading && (

            <section className={styles.panel}>

              Рассчитываем показатели...

            </section>

          )}


          {!loading && data && (

            <>

              <div className={styles.reportHeading}>

                <div>

                  <h2>{data.organization.name}</h2>

                  <p>

                    {shortDate(data.period.date_from)}

                    {" — "}

                    {shortDate(data.period.date_to)}

                    {" · "}

                    {data.period.days} дн.

                  </p>

                </div>

              </div>


              <div className={styles.metrics}>

                <MetricCard

                  label="Оборот"

                  value={formatMoney(data.summary.turnover)}

                  description="Стоимость выполненных услуг"

                />

                <MetricCard

                  label="Средний чек"

                  value={formatMoney(data.summary.average_check)}

                  description="На завершённую запись"

                />

                <MetricCard

                  label="Все бронирования"

                  value={data.summary.total_bookings}

                  description="За выбранный период"

                />

                <MetricCard

                  label="Выполненные услуги"

                  value={data.summary.completed}

                  description={`${data.summary.completion_rate}% всех записей`}

                />

                <MetricCard

                  label="Уникальные клиенты"

                  value={data.summary.unique_clients}

                  description="Завершённые посещения"

                />

                <MetricCard

                  label="Повторные клиенты"

                  value={`${data.summary.repeat_rate}%`}

                  description={`${data.summary.repeat_clients} клиентов`}

                />

                <MetricCard

                  label="Процент отмен"

                  value={`${data.summary.cancellation_rate}%`}

                  description={`${data.summary.cancelled} отменённых записей`}

                />

                <MetricCard

                  label="Неявки"

                  value={data.summary.no_show}

                  description="Клиент не посетил мастера"

                />

              </div>


              <div className={styles.chartGrid}>

                <DailyChart

                  key={`${data.organization.id}-${data.period.date_from}-${data.period.date_to}`}

                  data={data.daily}

                />

                <BookingStatuses

                  summary={data.summary}

                />

              </div>


              <PopularServices

                data={data.popular_services}

              />


              <BarberTable

                data={data.barbers}

              />


              <p className={styles.disclaimer}>

                Оборот рассчитывается по стоимости

                завершённых бронирований. Показатель

                не учитывает расходы, возвраты,

                комиссии и фактическую оплату.

              </p>

            </>

          )}

        </>

      )}

    </main>

  );

}
