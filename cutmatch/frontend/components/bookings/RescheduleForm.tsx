
"use client";

import { useState } from "react";

import { api } from "@/lib/api";
import styles from "./reschedule.module.css";


type Props = {
  bookingId: number;
  barberId: number;
  serviceId: number;
  currentStart: string;
  onSuccess: () => void;
  onCancel: () => void;
};

type Availability = {
  available_times: string[];
};


function getBishkekDate(value: Date) {

  const parts = new Intl.DateTimeFormat("en-CA", {

    timeZone: "Asia/Bishkek",

    year: "numeric",

    month: "2-digit",

    day: "2-digit",

  }).formatToParts(value);

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;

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


function formatTime(value: string) {

  return new Date(value).toLocaleTimeString("ru-RU", {

    timeZone: "Asia/Bishkek",

    hour: "2-digit",

    minute: "2-digit",

  });

}


export default function RescheduleForm({

  bookingId,

  barberId,

  serviceId,

  currentStart,

  onSuccess,

  onCancel,

}: Props) {

  const [date, setDate] = useState(
    getBishkekDate(new Date(currentStart))
  );

  const [times, setTimes] =
    useState<string[]>([]);

  const [selectedTime, setSelectedTime] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [checked, setChecked] =
    useState(false);

  const [error, setError] =
    useState("");


  async function loadAvailability() {

    if (!date) {

      setError("Выберите новую дату.");

      return;

    }

    setLoading(true);

    setError("");

    setTimes([]);

    setSelectedTime("");

    setChecked(false);

    try {

      const data = await api<Availability>(

        `/barbers/${barberId}/availability/` +

        `?service=${serviceId}&date=${date}`

      );

      if (!Array.isArray(data.available_times)) {

        throw new Error(
          "Некорректный ответ API расписания."
        );

      }

      const available = data.available_times.filter(
        (time) => {

          const timestamp = new Date(time).getTime();

          return (

            Number.isFinite(timestamp) &&

            timestamp > Date.now() &&

            timestamp !== new Date(currentStart).getTime()

          );

        }
      );

      setTimes(available);

      setChecked(true);

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось получить свободное время."

      );

    } finally {

      setLoading(false);

    }

  }


  async function reschedule() {

    if (!selectedTime) {

      setError("Выберите новое время.");

      return;

    }

    if (new Date(selectedTime).getTime() <= Date.now()) {

      setError("Нельзя выбрать прошедшее время.");

      return;

    }

    if (!window.confirm(

      `Перенести запись на ${formatDate(selectedTime)}?`

    )) {

      return;

    }

    setBusy(true);

    setError("");

    try {

      await api(`/bookings/${bookingId}/reschedule/`, {

        method: "POST",

        body: JSON.stringify({

          start: selectedTime,

        }),

      });

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось перенести запись."

      );

      setTimes([]);

      setSelectedTime("");

      setChecked(false);

      setBusy(false);

      return;

    }

    setBusy(false);

    onSuccess();

  }


  return (

    <section className={styles.panel}>

      <span className="eyebrow">

        ИЗМЕНЕНИЕ БРОНИРОВАНИЯ

      </span>


      <h3>Перенести запись</h3>


      <div className={styles.current}>

        <span>Текущая запись</span>

        <strong>

          {formatDate(currentStart)}

        </strong>

      </div>


      <label className={styles.field}>

        Новая дата посещения

        <input

          type="date"

          min={getBishkekDate(new Date())}

          value={date}

          disabled={loading || busy}

          onChange={(event) => {

            setDate(event.target.value);

            setTimes([]);

            setSelectedTime("");

            setChecked(false);

            setError("");

          }}

        />

      </label>


      <button

        type="button"

        disabled={loading || busy || !date}

        onClick={loadAvailability}

      >

        {loading

          ? "Загрузка..."

          : "Показать свободное время"}

      </button>


      {checked && times.length === 0 && (

        <div className={styles.empty}>

          На выбранную дату нет доступного времени.

          Попробуйте выбрать другой день.

        </div>

      )}


      {times.length > 0 && (

        <>

          <h4>Свободное время</h4>

          <div className={styles.times}>

            {times.map((time) => (

              <button

                key={time}

                type="button"

                disabled={busy || loading}

                aria-pressed={selectedTime === time}

                className={

                  selectedTime === time

                    ? styles.selected

                    : styles.time

                }

                onClick={() => setSelectedTime(time)}

              >

                {formatTime(time)}

              </button>

            ))}

          </div>

        </>

      )}


      {selectedTime && (

        <div className={styles.newBooking}>

          <span>Новое время посещения</span>

          <strong>

            {formatDate(selectedTime)}

          </strong>

        </div>

      )}


      {error && (

        <div className="auth-error" role="alert">

          {error}

        </div>

      )}


      <div className={styles.actions}>

        <button

          type="button"

          disabled={busy || loading || !selectedTime}

          onClick={reschedule}

        >

          {busy

            ? "Сохранение..."

            : "Подтвердить перенос"}

        </button>


        <button

          type="button"

          disabled={busy || loading}

          className={styles.secondary}

          onClick={onCancel}

        >

          Отмена

        </button>

      </div>


      <p className={styles.notice}>

        Мастер и услуга остаются прежними.

        Изменяется только дата и время посещения.

      </p>

    </section>

  );

}
