
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

import { api } from "@/lib/api";
import styles from "./schedule.module.css";


type Barber = {
  id: number;
  organization: number;
  display_name: string;
};

type Organization = {
  id: number;
  name: string;
};

type Schedule = {
  id: number;
  barber: number;
  weekday: number;
  start_time: string;
  end_time: string;
  is_working: boolean;
};

type TimeOff = {
  id: number;
  barber: number;
  start: string;
  end: string;
  reason: string;
};

type Page<T> = {
  results: T[];
  next: string | null;
};

const days = [
  "Понедельник",
  "Вторник",
  "Среда",
  "Четверг",
  "Пятница",
  "Суббота",
  "Воскресенье",
];

async function getAll<T>(
  path: string
): Promise<T[]> {

  let page = 1;

  const items: T[] = [];

  const separator = path.includes("?")
    ? "&"
    : "?";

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

  return new Date(value).toLocaleString(
    "ru-RU",
    {
      timeZone: "Asia/Bishkek",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  );

}


function toBishkekInput(value: string) {

  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Bishkek",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }
  ).formatToParts(new Date(value));

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return (
    `${get("year")}-${get("month")}-${get("day")}` +
    `T${get("hour")}:${get("minute")}`
  );

}


export default function SchedulePage() {

  const [barbers, setBarbers] =
    useState<Barber[]>([]);

  const [organizations, setOrganizations] =
    useState<Organization[]>([]);

  const [barberId, setBarberId] =
    useState("");

  const [schedules, setSchedules] =
    useState<Schedule[]>([]);

  const [timeOffs, setTimeOffs] =
    useState<TimeOff[]>([]);

  const [editingSchedule, setEditingSchedule] =
    useState<Schedule | null>(null);

  const [editingTimeOff, setEditingTimeOff] =
    useState<TimeOff | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [scheduleLoading, setScheduleLoading] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");


  useEffect(() => {

    async function initialize() {

      try {

        const [barberData, organizationData] =
          await Promise.all([

            getAll<Barber>(
              "/dashboard/barbers/"
            ),

            getAll<Organization>(
              "/my-organizations/"
            ),

          ]);

        setBarbers(barberData);
        setOrganizations(organizationData);

        if (barberData.length > 0) {

          setBarberId(
            String(barberData[0].id)
          );

        }

      } catch (error) {

        setError(
          error instanceof Error
            ? error.message
            : "Не удалось загрузить мастеров."
        );

      } finally {

        setLoading(false);

      }

    }

    initialize();

  }, []);


  useEffect(() => {

    if (!barberId) {
      return;
    }

    let active = true;

    setScheduleLoading(true);

    setSchedules([]);
    setTimeOffs([]);

    async function load() {

      try {

        const [scheduleData, timeOffData] =
          await Promise.all([

            getAll<Schedule>(
              `/dashboard/schedules/?barber=${barberId}`
            ),

            getAll<TimeOff>(
              `/dashboard/time-offs/?barber=${barberId}`
            ),

          ]);

        if (active) {

          setSchedules(scheduleData);
          setTimeOffs(timeOffData);

        }

      } catch (error) {

        if (active) {

          setError(
            error instanceof Error
              ? error.message
              : "Не удалось загрузить расписание."
          );

        }

      } finally {

        if (active) {
          setScheduleLoading(false);
        }

      }

    }

    load();

    return () => {
      active = false;
    };

  }, [barberId]);


  async function refresh() {

    const [scheduleData, timeOffData] =
      await Promise.all([

        getAll<Schedule>(
          `/dashboard/schedules/?barber=${barberId}`
        ),

        getAll<TimeOff>(
          `/dashboard/time-offs/?barber=${barberId}`
        ),

      ]);

    setSchedules(scheduleData);
    setTimeOffs(timeOffData);

  }


  async function run(
    task: () => Promise<void>,
    success: string
  ) {

    setBusy(true);
    setError("");
    setMessage("");

    try {

      await task();

      await refresh();

      setMessage(success);

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Произошла ошибка."
      );

    } finally {

      setBusy(false);

    }

  }


  async function saveSchedule(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    const form = event.currentTarget;

    const data = new FormData(form);

    const weekday = Number(
      data.get("weekday")
    );

    const startTime = String(
      data.get("start_time")
    );

    const endTime = String(
      data.get("end_time")
    );

    if (startTime >= endTime) {

      setError(
        "Время окончания должно быть позже начала."
      );

      return;

    }

    const payload = {

      barber: Number(barberId),

      weekday,

      start_time: startTime,

      end_time: endTime,

      is_working: data.get("is_working") === "on",

    };

    const existing = schedules.find(
      (schedule) => schedule.weekday === weekday
    );

    if (
      existing &&
      editingSchedule &&
      existing.id !== editingSchedule.id
    ) {

      setError(
        "Расписание для этого дня уже существует."
      );

      return;

    }

    const target = editingSchedule || existing;

    await run(async () => {

      if (target) {

        await api(
          `/dashboard/schedules/${target.id}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

      } else {

        await api("/dashboard/schedules/", {
          method: "POST",
          body: JSON.stringify(payload),
        });

      }

      setEditingSchedule(null);

      form.reset();

    }, "Расписание сохранено.");

  }


  async function deleteSchedule(id: number) {

    if (!window.confirm("Удалить рабочий день?")) {
      return;
    }

    await run(async () => {

      await api(
        `/dashboard/schedules/${id}/`,
        {
          method: "DELETE",
        }
      );

      setEditingSchedule(null);

    }, "Рабочий день удалён.");

  }


  async function saveTimeOff(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    const form = event.currentTarget;

    const data = new FormData(form);

    const start = String(data.get("start"));

    const end = String(data.get("end"));

    if (start >= end) {

      setError(
        "Дата окончания должна быть позже начала."
      );

      return;

    }

    const payload = {

      barber: Number(barberId),

      start: `${start}:00+06:00`,

      end: `${end}:00+06:00`,

      reason: String(data.get("reason")),

    };

    await run(async () => {

      if (editingTimeOff) {

        await api(
          `/dashboard/time-offs/${editingTimeOff.id}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

      } else {

        await api("/dashboard/time-offs/", {
          method: "POST",
          body: JSON.stringify(payload),
        });

      }

      setEditingTimeOff(null);

      form.reset();

    }, "Период отсутствия сохранён.");

  }


  async function deleteTimeOff(id: number) {

    if (!window.confirm("Удалить период отсутствия?")) {
      return;
    }

    await run(async () => {

      await api(
        `/dashboard/time-offs/${id}/`,
        {
          method: "DELETE",
        }
      );

      setEditingTimeOff(null);

    }, "Период отсутствия удалён.");

  }


  if (loading) {

    return (
      <main className="container section">
        Загрузка расписания...
      </main>
    );

  }


  return (

    <main className="container section">

      <span className="eyebrow">
        УПРАВЛЕНИЕ БИЗНЕСОМ
      </span>

      <h2>Расписание мастеров</h2>

      <p className="muted">
        Настройте рабочее время, выходные и перерывы.
      </p>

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


      {barbers.length === 0 ? (

        <section className="empty">

          <h3>Нет доступных мастеров</h3>

          <p>
            Сначала создайте профиль мастера.
          </p>

          <Link
            href="/dashboard/manage"
            className="primary-link"
          >
            Мастера и услуги
          </Link>

        </section>

      ) : (

        <>

          <section className={styles.panel}>

            <label className={styles.field}>

              Выберите мастера

              <select
                value={barberId}
                disabled={busy}
                onChange={(event) => {

                  setBarberId(event.target.value);

                  setEditingSchedule(null);
                  setEditingTimeOff(null);
                  setSchedules([]);
                  setTimeOffs([]);
                  setScheduleLoading(true);

                  setMessage("");
                  setError("");

                }}
              >

                {barbers.map((barber) => (

                  <option
                    key={barber.id}
                    value={barber.id}
                  >

                    {barber.display_name}

                    {" — "}

                    {
                      organizations.find(
                        (organization) =>
                          organization.id ===
                          barber.organization
                      )?.name || "Организация"
                    }

                  </option>

                ))}

              </select>

            </label>

          </section>


          {scheduleLoading ? (

            <p>Загрузка рабочего графика...</p>

          ) : (

            <>

              <section className={styles.panel}>

                <h3>Рабочая неделя</h3>

                <div className={styles.week}>

                  {days.map((day, index) => {

                    const schedule = schedules.find(
                      (item) => item.weekday === index
                    );

                    const working =
                      Boolean(schedule?.is_working);

                    return (

                      <article
                        key={day}
                        className={
                          working
                            ? styles.workingDay
                            : styles.dayOff
                        }
                      >

                        <strong>{day}</strong>

                        <span>

                          {working
                            ? "Рабочий день"
                            : "Выходной"}

                        </span>

                        <h4>

                          {working
                            ? (
                              `${schedule!.start_time.slice(0, 5)}` +
                              ` – ${schedule!.end_time.slice(0, 5)}`
                            )
                            : "—"}

                        </h4>

                        {schedule && (

                          <div className={styles.actions}>

                            <button
                              disabled={busy}
                              className={styles.secondary}
                              onClick={() =>
                                setEditingSchedule(schedule)
                              }
                            >
                              Изменить
                            </button>

                            <button
                              disabled={busy}
                              className={styles.danger}
                              onClick={() =>
                                deleteSchedule(schedule.id)
                              }
                            >
                              Удалить
                            </button>

                          </div>

                        )}

                      </article>

                    );

                  })}

                </div>

              </section>


              <div className={styles.grid}>

                <section className={styles.panel}>

                  <h3>

                    {editingSchedule
                      ? "Редактирование графика"
                      : "Настроить рабочий день"}

                  </h3>

                  <form
                    key={`${barberId}-${editingSchedule?.id || "new"}`}
                    className={styles.form}
                    onSubmit={saveSchedule}
                  >

                    <label>

                      День недели

                      <select
                        name="weekday"
                        defaultValue={
                          editingSchedule?.weekday ?? 0
                        }
                        required
                      >

                        {days.map((day, index) => (

                          <option
                            key={day}
                            value={index}
                          >
                            {day}
                          </option>

                        ))}

                      </select>

                    </label>

                    <label>

                      Начало рабочего дня

                      <input
                        type="time"
                        name="start_time"
                        required
                        defaultValue={
                          editingSchedule?.start_time.slice(0, 5)
                          || "09:00"
                        }
                      />

                    </label>

                    <label>

                      Конец рабочего дня

                      <input
                        type="time"
                        name="end_time"
                        required
                        defaultValue={
                          editingSchedule?.end_time.slice(0, 5)
                          || "18:00"
                        }
                      />

                    </label>

                    <label className={styles.checkbox}>

                      <input
                        type="checkbox"
                        name="is_working"
                        defaultChecked={
                          editingSchedule?.is_working ?? true
                        }
                      />

                      Рабочий день

                    </label>

                    <button disabled={busy}>

                      {busy
                        ? "Сохранение..."
                        : "Сохранить расписание"}

                    </button>

                    {editingSchedule && (

                      <button
                        type="button"
                        disabled={busy}
                        className={styles.secondary}
                        onClick={() =>
                          setEditingSchedule(null)
                        }
                      >
                        Отмена
                      </button>

                    )}

                  </form>

                </section>


                <section className={styles.panel}>

                  <h3>

                    {editingTimeOff
                      ? "Редактирование отсутствия"
                      : "Добавить отсутствие"}

                  </h3>

                  <form
                    key={`${barberId}-${editingTimeOff?.id || "new"}`}
                    className={styles.form}
                    onSubmit={saveTimeOff}
                  >

                    <label>

                      Начало

                      <input
                        type="datetime-local"
                        name="start"
                        required
                        defaultValue={
                          editingTimeOff
                            ? toBishkekInput(editingTimeOff.start)
                            : ""
                        }
                      />

                    </label>

                    <label>

                      Окончание

                      <input
                        type="datetime-local"
                        name="end"
                        required
                        defaultValue={
                          editingTimeOff
                            ? toBishkekInput(editingTimeOff.end)
                            : ""
                        }
                      />

                    </label>

                    <label>

                      Причина

                      <input
                        name="reason"
                        placeholder="Перерыв, отпуск, выходной"
                        defaultValue={editingTimeOff?.reason}
                      />

                    </label>

                    <p className="muted">
                      Часовой пояс: Бишкек (UTC+6)
                    </p>

                    <button disabled={busy}>

                      {busy
                        ? "Сохранение..."
                        : "Сохранить отсутствие"}

                    </button>

                    {editingTimeOff && (

                      <button
                        type="button"
                        disabled={busy}
                        className={styles.secondary}
                        onClick={() =>
                          setEditingTimeOff(null)
                        }
                      >
                        Отмена
                      </button>

                    )}

                  </form>

                </section>

              </div>


              <section className={styles.panel}>

                <h3>Перерывы и отсутствия</h3>

                {timeOffs.length === 0 && (

                  <p className="muted">
                    Отсутствия пока не добавлены.
                  </p>

                )}

                {timeOffs.map((item) => (

                  <article
                    key={item.id}
                    className={styles.item}
                  >

                    <div>

                      <strong>
                        {item.reason || "Отсутствие"}
                      </strong>

                      <p>
                        Начало: {formatDate(item.start)}
                      </p>

                      <p>
                        Окончание: {formatDate(item.end)}
                      </p>

                    </div>

                    <div className={styles.actions}>

                      <button
                        disabled={busy}
                        className={styles.secondary}
                        onClick={() =>
                          setEditingTimeOff(item)
                        }
                      >
                        Изменить
                      </button>

                      <button
                        disabled={busy}
                        className={styles.danger}
                        onClick={() =>
                          deleteTimeOff(item.id)
                        }
                      >
                        Удалить
                      </button>

                    </div>

                  </article>

                ))}

              </section>

            </>

          )}

        </>

      )}

    </main>

  );

}
