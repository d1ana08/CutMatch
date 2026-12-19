
"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

import { api } from "@/lib/api";
import styles from "./booking.module.css";

type Barber = {
  id: number;
  display_name: string;
  specialization: string;
  organization_name: string;
  address: string;
  description: string;
  experience: number;
};

type Service = {
  id: number;
  name: string;
  description: string;
  price: string;
  duration: number;
};

function BarberDetails() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const id = params.id;

  const [barber, setBarber] = useState<Barber | null>(null);
  const [services, setServices] = useState<Service[]>([]);

  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState("");
  const [times, setTimes] = useState<string[]>([]);
  const [selectedTime, setSelectedTime] = useState("");

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState("");

  const selectedService = services.find(
    (service) => service.id === Number(serviceId)
  );

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const [barberData, serviceData] =
          await Promise.all([
            api<Barber>(`/barbers/${id}/`),
            api<Service[]>(`/barbers/${id}/services/`),
          ]);

        if (active) {
          setBarber(barberData);
          setServices(serviceData);
        }
      } catch {
        if (active) {
          setError("Не удалось загрузить профиль мастера.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      active = false;
    };
  }, [id]);

  function resetTimes() {
    setTimes([]);
    setSelectedTime("");
    setChecked(false);
    setError("");
  }

  async function loadTimes() {
    if (!serviceId || !date) {
      setError("Выберите услугу и дату.");
      return;
    }

    setBusy(true);
    resetTimes();

    try {
      const data = await api<{
        available_times: string[];
      }>(
        `/barbers/${id}/availability/` +
        `?service=${serviceId}&date=${date}`
      );

      setTimes(data.available_times);
      setChecked(true);

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Не удалось получить расписание."
      );
    } finally {
      setBusy(false);
    }
  }

  async function createBooking() {
    if (!serviceId || !selectedTime) {
      setError("Выберите услугу и время.");
      return;
    }

    setBusy(true);
    setError("");

    try {
      await api("/auth/me/");

    } catch (error) {
      setError(
        "Для записи необходимо войти в аккаунт. " +
        "Если вы уже вошли, проверьте соединение с сервером."
      );
      setBusy(false);
      return;
    }

    try {
      await api("/bookings/", {
        method: "POST",
        body: JSON.stringify({
          barber: Number(id),
          service: Number(serviceId),
          start: selectedTime,
        }),
      });

      router.push("/bookings");

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Не удалось создать запись."
      );

      setSelectedTime("");
      setTimes([]);
      setChecked(false);

    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="container section">
        Загрузка профиля...
      </main>
    );
  }

  if (!barber) {
    return (
      <main className="container section">
        <p>{error || "Мастер не найден."}</p>
        <Link href="/" className="primary-link">
          Вернуться в каталог
        </Link>
      </main>
    );
  }

  return (
    <>
      

      <main className="container section">

        <Link href="/" className="catalog-link">
          ← Вернуться в каталог
        </Link>

        <div className={styles.layout}>

          <section className={styles.panel}>

            <div className={styles.avatar}>
              {barber.display_name.charAt(0).toUpperCase()}
            </div>

            <h2>{barber.display_name}</h2>

            <p>{barber.specialization}</p>
            <p>{barber.organization_name}</p>
            <p>{barber.address}</p>

            <p>Опыт работы: {barber.experience} лет</p>

            <h3>О мастере</h3>

            <p>
              {barber.description || "Описание пока отсутствует."}
            </p>

            <h3>Услуги и цены</h3>

            {services.length === 0 && (
              <p>Мастер пока не добавил услуги.</p>
            )}

            {services.map((service) => (
              <div
                key={service.id}
                className={styles.service}
              >
                <div>
                  <strong>{service.name}</strong>

                  <p>{service.duration} минут</p>

                  <p>{service.description}</p>
                </div>

                <strong>{service.price} сом</strong>
              </div>
            ))}

          </section>

          <section className={styles.panel}>

            <span className="eyebrow">
              ОНЛАЙН-ЗАПИСЬ
            </span>

            <h2>Записаться</h2>

            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}

            <label htmlFor="service">
              Выберите услугу
            </label>

            <select
              id="service"
              value={serviceId}
              disabled={busy}
              onChange={(e) => {
                setServiceId(e.target.value);
                resetTimes();
              }}
            >
              <option value="">
                Выберите услугу
              </option>

              {services.map((service) => (
                <option
                  key={service.id}
                  value={service.id}
                >
                  {service.name} — {service.price} сом
                </option>
              ))}
            </select>

            <label htmlFor="date">
              Дата посещения
            </label>

            <input
              id="date"
              type="date"
              disabled={busy}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                resetTimes();
              }}
            />

            <button
              disabled={busy || !date || !serviceId}
              onClick={loadTimes}
            >
              {busy
                ? "Загрузка..."
                : "Показать свободное время"}
            </button>

            {checked && times.length === 0 && (
              <p>На эту дату свободного времени нет.</p>
            )}

            {times.length > 0 && (
              <>
                <h3>Свободное время</h3>

                <div className={styles.times}>

                  {times.map((time) => (
                    <button
                      key={time}
                      disabled={busy}
                      aria-pressed={selectedTime === time}
                      className={
                        selectedTime === time
                          ? styles.activeTime
                          : styles.time
                      }
                      onClick={() => setSelectedTime(time)}
                    >
                      {new Date(time).toLocaleTimeString(
                        "ru-RU",
                        {
                          timeZone: "Asia/Bishkek",
                          hour: "2-digit",
                          minute: "2-digit",
                        }
                      )}
                    </button>
                  ))}

                </div>
              </>
            )}

            {selectedService && (
              <div className={styles.total}>

                <span>Стоимость</span>

                <strong>
                  {selectedService.price} сом
                </strong>

                <span>Длительность</span>

                <strong>
                  {selectedService.duration} мин.
                </strong>

              </div>
            )}

            <button
              disabled={busy || !selectedTime}
              onClick={createBooking}
            >
              Подтвердить запись
            </button>

            <Link href="/login" className="back-link">
              Войти в аккаунт
            </Link>

          </section>

        </div>

      </main>
    </>
  );
}

export default function BarberPage() {
  return (
    <Suspense fallback={<p>Загрузка мастера...</p>}>
      <BarberDetails />
    </Suspense>
  );
}
