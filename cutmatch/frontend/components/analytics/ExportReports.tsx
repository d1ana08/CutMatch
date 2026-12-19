
"use client";

import { useEffect, useState } from "react";

import type { FormEvent } from "react";

import { api } from "@/lib/api";

import styles from "./export.module.css";


const BASE_URL = (

  process.env.NEXT_PUBLIC_API_URL ||

  "http://127.0.0.1:8000/api/v1"

).replace(/\/$/, "");


type Organization = {

  id: number;

  name: string;

  status: string;

};


type Page<T> = {

  results: T[];

  next: string | null;

};


type FileFormat = "xlsx" | "csv";


type ReportType =

  | "all"

  | "summary"

  | "daily"

  | "barbers"

  | "services"

  | "bookings";


const reports: {

  value: ReportType;

  label: string;

  description: string;

}[] = [

  {

    value: "all",

    label: "Полный бизнес-отчёт",

    description: "Все показатели в одном файле Excel.",

  },

  {

    value: "summary",

    label: "Общая статистика",

    description: "Оборот, клиенты, средний чек и KPI.",

  },

  {

    value: "daily",

    label: "Динамика по дням",

    description: "Ежедневные показатели бизнеса.",

  },

  {

    value: "barbers",

    label: "Статистика мастеров",

    description: "Индивидуальные показатели сотрудников.",

  },

  {

    value: "services",

    label: "Популярные услуги",

    description: "Количество выполнений и оборот.",

  },

  {

    value: "bookings",

    label: "История бронирований",

    description: "Записи клиентов за выбранный период.",

  },

];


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


async function getOrganizations() {

  const items: Organization[] = [];

  let page = 1;

  while (true) {

    const data = await api<Page<Organization>>(

      `/my-organizations/?page=${page}`

    );

    items.push(...data.results);

    if (!data.next) {

      return items.filter(

        (item) => item.status !== "blocked"

      );

    }

    page++;

  }

}


function FileIcon() {

  return (

    <svg

      width="34"

      height="34"

      viewBox="0 0 24 24"

      fill="none"

      stroke="currentColor"

      strokeWidth="1.6"

      strokeLinecap="round"

      strokeLinejoin="round"

      aria-hidden="true"

    >

      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />

      <path d="M14 2v6h6M8 12h8M8 16h8M12 12v8M8 20h8" />

    </svg>

  );

}


export default function ExportReports() {

  const [organizations, setOrganizations] =

    useState<Organization[]>([]);


  const [organizationId, setOrganizationId] =

    useState("");


  const [dateFrom, setDateFrom] =

    useState("");


  const [dateTo, setDateTo] =

    useState("");


  const [today, setToday] =

    useState("");


  const [fileFormat, setFileFormat] =

    useState<FileFormat>("xlsx");


  const [report, setReport] =

    useState<ReportType>("all");


  const [loading, setLoading] =

    useState(true);


  const [busy, setBusy] =

    useState(false);


  const [error, setError] =

    useState("");


  const [message, setMessage] =

    useState("");


  useEffect(() => {

    let active = true;

    setToday(getDate());

    setDateFrom(getDate(-29));

    setDateTo(getDate());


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

        setError(

          error instanceof Error

            ? error.message

            : "Не удалось загрузить организации."

        );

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


  function selectPeriod(days: number) {

    setDateFrom(

      getDate(-(days - 1))

    );

    setDateTo(getDate());

    setMessage("");

  }


  function changeFormat(format: FileFormat) {

    setFileFormat(format);

    setMessage("");

    if (

      format === "csv" &&

      report === "all"

    ) {

      setReport("summary");

    }

  }


  async function downloadReport(

    event: FormEvent<HTMLFormElement>

  ) {

    event.preventDefault();

    if (busy || !organizationId) {

      return;

    }

    setError("");

    setMessage("");


    if (dateFrom > dateTo) {

      setError(

        "Начальная дата не может быть позже конечной."

      );

      return;

    }

    setBusy(true);

    try {

      const params = new URLSearchParams({

        organization: organizationId,

        date_from: dateFrom,

        date_to: dateTo,

        report,

        file_format: fileFormat,

      });


      const response = await fetch(

        `${BASE_URL}/dashboard/analytics/export/?${params.toString()}`,

        {

          method: "GET",

          credentials: "include",

          cache: "no-store",

        }

      );


      if (!response.ok) {

        if (response.status === 401 ||

            response.status === 403) {

          throw new Error(

            "Нет доступа. Войдите в аккаунт владельца."

          );

        }

        if (response.status === 429) {

          throw new Error(

            "Превышен лимит скачивания отчётов."

          );

        }

        const data = await response.json()

          .catch(() => null);

        const details =

          data && typeof data === "object"

            ? Object.values(data).flat().join(" ")

            : "";

        throw new Error(

          details ||

          `Не удалось получить отчёт: ${response.status}`

        );

      }


      const expectedType = fileFormat === "xlsx"

        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

        : "text/csv";

      const contentType =

        response.headers.get("content-type") || "";

      if (!contentType.includes(expectedType)) {

        throw new Error(

          "Сервер вернул неподдерживаемый формат файла."

        );

      }


      const blob = await response.blob();

      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");

      link.href = url;

      link.download =

        `cutmatch_${organizationId}_${report}_${dateFrom}_${dateTo}.${fileFormat}`;

      document.body.appendChild(link);

      link.click();

      link.remove();

      window.setTimeout(() => {

        URL.revokeObjectURL(url);

      }, 1000);

      setMessage(

        "Отчёт сформирован. Скачивание запущено."

      );

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось скачать отчёт."

      );

    } finally {

      setBusy(false);

    }

  }


  if (loading) {

    return (

      <section className={styles.panel}>

        Загрузка параметров экспорта...

      </section>

    );

  }


  return (

    <section className={styles.panel}>

      <div className={styles.heading}>

        <div className={styles.fileIcon}>

          <FileIcon />

        </div>

        <div>

          <span className="eyebrow">

            BUSINESS REPORTS

          </span>

          <h2>Экспорт отчётности</h2>

          <p>

            Скачивайте бизнес-отчёты

            в Excel или CSV.

          </p>

        </div>

      </div>


      {error && (

        <div className="auth-error" role="alert">

          {error}

        </div>

      )}


      {message && (

        <div className={styles.success} role="status">

          {message}

        </div>

      )}


      {organizations.length === 0 ? (

        <p className={styles.empty}>

          Нет доступных организаций для экспорта.

        </p>

      ) : (

        <form

          className={styles.form}

          onSubmit={downloadReport}

        >

          <label className={styles.field}>

            Организация

            <select

              value={organizationId}

              required

              disabled={busy}

              onChange={(event) =>

                setOrganizationId(event.target.value)

              }

            >

              {organizations.map((item) => (

                <option key={item.id} value={item.id}>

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

                disabled={busy}

                className={styles.secondary}

                onClick={() =>

                  selectPeriod(Number(days))

                }

              >

                {label}

              </button>

            ))}

          </div>


          <div className={styles.dateGrid}>

            <label className={styles.field}>

              Начало периода

              <input

                required

                type="date"

                max={today}

                disabled={busy}

                value={dateFrom}

                onChange={(event) =>

                  setDateFrom(event.target.value)

                }

              />

            </label>


            <label className={styles.field}>

              Конец периода

              <input

                required

                type="date"

                min={dateFrom}

                max={today}

                disabled={busy}

                value={dateTo}

                onChange={(event) =>

                  setDateTo(event.target.value)

                }

              />

            </label>

          </div>


          <h3>Формат файла</h3>


          <div className={styles.formatGrid}>

            <button

              type="button"

              disabled={busy}

              aria-pressed={fileFormat === "xlsx"}

              className={`${styles.formatCard} ${

                fileFormat === "xlsx"

                  ? styles.selected

                  : ""

              }`}

              onClick={() => changeFormat("xlsx")}

            >

              <FileIcon />

              <strong>Excel</strong>

              <span>.xlsx</span>

              <small>

                Оформленные таблицы и отдельные листы

              </small>

            </button>


            <button

              type="button"

              disabled={busy}

              aria-pressed={fileFormat === "csv"}

              className={`${styles.formatCard} ${

                fileFormat === "csv"

                  ? styles.selected

                  : ""

              }`}

              onClick={() => changeFormat("csv")}

            >

              <FileIcon />

              <strong>CSV</strong>

              <span>.csv</span>

              <small>

                Импорт в другие системы

              </small>

            </button>

          </div>


          <h3>Тип отчёта</h3>


          <div className={styles.reportList}>

            {reports.filter(

              (item) =>

                fileFormat === "xlsx" ||

                item.value !== "all"

            ).map((item) => (

              <label

                key={item.value}

                className={`${styles.reportOption} ${

                  report === item.value

                    ? styles.selected

                    : ""

                }`}

              >

                <input

                  type="radio"

                  name="report"

                  value={item.value}

                  checked={report === item.value}

                  disabled={busy}

                  onChange={() => setReport(item.value)}

                />

                <div>

                  <strong>{item.label}</strong>

                  <small>{item.description}</small>

                </div>

              </label>

            ))}

          </div>


          <button

            className={styles.downloadButton}

            disabled={busy || !organizationId}

          >

            {busy

              ? "Формирование отчёта..."

              : `Скачать отчёт ${fileFormat.toUpperCase()}`}

          </button>


          <p className={styles.notice}>

            Отчёт содержит данные выбранной организации.

            Не передавайте файлы с данными клиентов

            посторонним лицам.

          </p>

        </form>

      )}

    </section>

  );

}
