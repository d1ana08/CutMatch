
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

import { api } from "@/lib/api";
import styles from "./manage.module.css";

type Organization = {
  id: number;
  name: string;
  status: string;
};

type Barber = {
  id: number;
  organization: number;
  display_name: string;
  specialization: string;
  experience: number;
  description: string;
  is_active: boolean;
};

type Service = {
  id: number;
  organization: number;
  name: string;
  description: string;
  price: string;
  duration: number;
  is_active: boolean;
};

type Assignment = {
  id: number;
  barber: number;
  service: number;
  barber_name: string;
  service_name: string;
};

type Page<T> = {
  results: T[];
  next: string | null;
};

async function getAll<T>(path: string): Promise<T[]> {

  const items: T[] = [];

  let page = 1;

  while (true) {

    const data = await api<Page<T>>(
      `${path}?page=${page}`
    );

    items.push(...data.results);

    if (!data.next) {
      return items;
    }

    page++;
  }
}

export default function ManagePage() {

  const [organizations, setOrganizations] =
    useState<Organization[]>([]);

  const [organizationId, setOrganizationId] =
    useState("");

  const [barbers, setBarbers] =
    useState<Barber[]>([]);

  const [services, setServices] =
    useState<Service[]>([]);

  const [assignments, setAssignments] =
    useState<Assignment[]>([]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [editingService, setEditingService] =
    useState<Service | null>(null);

  const [editingBarber, setEditingBarber] =
    useState<Barber | null>(null);

  const selectedOrganization = organizations.find(
    (item) => item.id === Number(organizationId)
  );

  const currentBarbers = barbers.filter(
    (item) => item.organization === Number(organizationId)
  );

  const currentServices = services.filter(
    (item) => item.organization === Number(organizationId)
  );

  const currentAssignments = assignments.filter(
    (item) => currentBarbers.some(
      (barber) => barber.id === item.barber
    )
  );

  async function loadData() {

    const [barberData, serviceData, assignmentData] =
      await Promise.all([
        getAll<Barber>("/dashboard/barbers/"),
        getAll<Service>("/dashboard/services/"),
        getAll<Assignment>("/dashboard/barber-services/"),
      ]);

    setBarbers(barberData);
    setServices(serviceData);
    setAssignments(assignmentData);
  }

  useEffect(() => {

    async function initialize() {

      try {

        const data = await getAll<Organization>(
          "/my-organizations/"
        );

        const available = data.filter(
          (item) => item.status !== "blocked"
        );

        setOrganizations(available);

        if (available.length > 0) {

          setOrganizationId(
            String(available[0].id)
          );

          await loadData();
        }

      } catch (error) {

        setError(
          error instanceof Error
            ? error.message
            : "Не удалось загрузить данные."
        );

      } finally {

        setLoading(false);

      }
    }

    initialize();

  }, []);

  async function run(
    task: () => Promise<void>,
    success: string
  ) {

    setBusy(true);
    setError("");
    setMessage("");

    try {

      await task();

      setMessage(success);

      await loadData();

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

  async function saveBarber(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);

    const payload = {
      display_name: String(data.get("display_name")),
      specialization: String(data.get("specialization")),
      description: String(data.get("description")),
      experience: Number(data.get("experience")),
    };

    await run(async () => {

      if (editingBarber) {

        await api(
          `/dashboard/barbers/${editingBarber.id}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

      } else {

        await api("/dashboard/barbers/", {
          method: "POST",
          body: JSON.stringify({
            organization: Number(organizationId),
            ...payload,
          }),
        });

      }

      setEditingBarber(null);
      form.reset();

    }, "Профиль мастера сохранён.");
  }

  async function saveService(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);

    const payload = {
      organization: Number(organizationId),
      name: String(data.get("name")),
      description: String(data.get("description")),
      price: String(data.get("price")),
      duration: Number(data.get("duration")),
    };

    await run(async () => {

      if (editingService) {

        await api(
          `/dashboard/services/${editingService.id}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

      } else {

        await api("/dashboard/services/", {
          method: "POST",
          body: JSON.stringify(payload),
        });

      }

      setEditingService(null);
      form.reset();

    }, "Услуга сохранена.");
  }

  async function assignService(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    const form = event.currentTarget;
    const data = new FormData(form);

    await run(async () => {

      await api("/dashboard/barber-services/", {
        method: "POST",
        body: JSON.stringify({
          barber: Number(data.get("barber")),
          service: Number(data.get("service")),
        }),
      });

      form.reset();

    }, "Услуга назначена мастеру.");
  }

  async function toggleService(service: Service) {

    await run(async () => {

      await api(
        `/dashboard/services/${service.id}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            is_active: !service.is_active,
          }),
        }
      );

    }, "Статус услуги изменён.");
  }

  async function toggleBarber(barber: Barber) {

    await run(async () => {

      await api(
        `/dashboard/barbers/${barber.id}/`,
        {
          method: "PATCH",
          body: JSON.stringify({
            is_active: !barber.is_active,
          }),
        }
      );

    }, "Статус мастера изменён.");
  }

  async function removeAssignment(id: number) {

    if (!window.confirm("Убрать назначенную услугу?")) {
      return;
    }

    await run(async () => {

      await api(
        `/dashboard/barber-services/${id}/`,
        {
          method: "DELETE",
        }
      );

    }, "Назначение удалено.");
  }

  if (loading) {

    return (
      <main className="container section">
        Загрузка панели управления...
      </main>
    );
  }

  return (

    <main className="container section">

      <Link href="/dashboard" className="catalog-link">
        ← Мои организации
      </Link>

      <h2>Мастера и услуги</h2>

      <p className="muted">
        Управляйте профилями, стоимостью и услугами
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

      {organizations.length === 0 ? (

        <section className="empty">

          <h3>Нет доступных организаций</h3>

          <p>
            Войдите в аккаунт и создайте организацию.
          </p>

          <Link href="/dashboard" className="primary-link">
            Мои организации
          </Link>

        </section>

      ) : (

        <>

          <section className={styles.panel}>

            <label className={styles.field}>

              Выберите организацию

              <select
                value={organizationId}
                disabled={busy}
                onChange={(event) => {
                  setOrganizationId(event.target.value);
                  setEditingBarber(null);
                  setEditingService(null);
                  setError("");
                  setMessage("");
                }}
              >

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

            {selectedOrganization?.status === "pending" && (

              <p className={styles.notice}>
                Организация находится на модерации.
                Настройка услуг доступна, но публичный
                каталог пока скрыт.
              </p>

            )}

          </section>

          <div className={styles.stats}>

            <article>
              <span>Мастера</span>
              <strong>{currentBarbers.length}</strong>
            </article>

            <article>
              <span>Услуги</span>
              <strong>{currentServices.length}</strong>
            </article>

            <article>
              <span>Назначения</span>
              <strong>{currentAssignments.length}</strong>
            </article>

          </div>

          <div className={styles.grid}>

            <section className={styles.panel}>

              <h3>
                {editingBarber
                  ? "Редактирование мастера"
                  : "Создать свой профиль мастера"}
              </h3>

              <form
                key={`${organizationId}-${editingBarber?.id || "new"}`}
                className={styles.form}
                onSubmit={saveBarber}
              >

                <label>
                  Имя мастера

                  <input
                    name="display_name"
                    required
                    maxLength={150}
                    defaultValue={editingBarber?.display_name}
                  />

                </label>

                <label>
                  Специализация

                  <input
                    name="specialization"
                    maxLength={150}
                    defaultValue={editingBarber?.specialization}
                  />

                </label>

                <label>
                  Опыт работы, лет

                  <input
                    name="experience"
                    type="number"
                    min={0}
                    max={80}
                    defaultValue={editingBarber?.experience || 0}
                    required
                  />

                </label>

                <label>
                  Описание

                  <textarea
                    name="description"
                    rows={3}
                    defaultValue={editingBarber?.description}
                  />

                </label>

                <button disabled={busy}>
                  {editingBarber
                    ? "Сохранить изменения"
                    : "Создать профиль"}
                </button>

                {editingBarber && (

                  <button
                    type="button"
                    className={styles.secondary}
                    onClick={() => setEditingBarber(null)}
                    disabled={busy}
                  >
                    Отмена
                  </button>

                )}

              </form>

            </section>

            <section className={styles.panel}>

              <h3>
                {editingService
                  ? "Редактирование услуги"
                  : "Новая услуга"}
              </h3>

              <form
                key={`${organizationId}-${editingService?.id || "new"}`}
                className={styles.form}
                onSubmit={saveService}
              >

                <label>
                  Название услуги

                  <input
                    name="name"
                    required
                    maxLength={150}
                    defaultValue={editingService?.name}
                  />

                </label>

                <label>
                  Стоимость, сом

                  <input
                    name="price"
                    type="number"
                    min={0}
                    max={99999999.99}
                    step="0.01"
                    required
                    defaultValue={editingService?.price}
                  />

                </label>

                <label>
                  Длительность, минут

                  <input
                    name="duration"
                    type="number"
                    min={15}
                    max={480}
                    step={15}
                    required
                    defaultValue={editingService?.duration || 30}
                  />

                </label>

                <label>
                  Описание

                  <textarea
                    name="description"
                    rows={3}
                    defaultValue={editingService?.description}
                  />

                </label>

                <button disabled={busy}>
                  {editingService
                    ? "Сохранить изменения"
                    : "Добавить услугу"}
                </button>

                {editingService && (

                  <button
                    type="button"
                    className={styles.secondary}
                    onClick={() => setEditingService(null)}
                    disabled={busy}
                  >
                    Отмена
                  </button>

                )}

              </form>

            </section>

          </div>

          <section className={styles.panel}>

            <h3>Мастера организации</h3>

            {currentBarbers.length === 0 && (
              <p>Профили мастеров пока отсутствуют.</p>
            )}

            {currentBarbers.map((barber) => (

              <article
                className={styles.item}
                key={barber.id}
              >

                <div>

                  <strong>{barber.display_name}</strong>

                  <p>{barber.specialization}</p>

                  <p>Опыт: {barber.experience} лет</p>

                  <p>
                    {barber.is_active
                      ? "Активный"
                      : "Неактивный"}
                  </p>

                </div>

                <div className={styles.actions}>

                  <button
                    disabled={busy}
                    className={styles.secondary}
                    onClick={() => setEditingBarber(barber)}
                  >
                    Изменить
                  </button>

                  <button
                    disabled={busy}
                    className={styles.secondary}
                    onClick={() => toggleBarber(barber)}
                  >
                    {barber.is_active
                      ? "Деактивировать"
                      : "Активировать"}
                  </button>

                </div>

              </article>

            ))}

          </section>

          <section className={styles.panel}>

            <h3>Услуги и цены</h3>

            {currentServices.length === 0 && (
              <p>Добавьте первую услугу.</p>
            )}

            {currentServices.map((service) => (

              <article
                key={service.id}
                className={styles.item}
              >

                <div>

                  <strong>{service.name}</strong>

                  <p>
                    {service.price} сом ·
                    {" "}
                    {service.duration} мин.
                  </p>

                  <p>
                    {service.is_active
                      ? "Активна"
                      : "Неактивна"}
                  </p>

                </div>

                <div className={styles.actions}>

                  <button
                    disabled={busy}
                    className={styles.secondary}
                    onClick={() => setEditingService(service)}
                  >
                    Изменить
                  </button>

                  <button
                    disabled={busy}
                    className={styles.secondary}
                    onClick={() => toggleService(service)}
                  >
                    {service.is_active
                      ? "Деактивировать"
                      : "Активировать"}
                  </button>

                </div>

              </article>

            ))}

          </section>

          <section className={styles.panel}>

            <h3>Назначить услугу мастеру</h3>

            <form
              key={organizationId}
              className={styles.form}
              onSubmit={assignService}
            >

              <label>

                Мастер

                <select name="barber" required>

                  <option value="">
                    Выберите мастера
                  </option>

                  {currentBarbers.filter(
                    (barber) => barber.is_active
                  ).map((barber) => (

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

                Услуга

                <select name="service" required>

                  <option value="">
                    Выберите услугу
                  </option>

                  {currentServices.filter(
                    (service) => service.is_active
                  ).map((service) => (

                    <option
                      key={service.id}
                      value={service.id}
                    >
                      {service.name}
                    </option>

                  ))}

                </select>

              </label>

              <button disabled={
                busy ||
                !currentBarbers.some((barber) => barber.is_active) ||
                !currentServices.some((service) => service.is_active)
              }>
                Назначить услугу
              </button>

            </form>

          </section>

          <section className={styles.panel}>

            <h3>Назначенные услуги</h3>

            {currentAssignments.length === 0 && (
              <p>Назначенных услуг пока нет.</p>
            )}

            {currentAssignments.map((assignment) => (

              <article
                className={styles.item}
                key={assignment.id}
              >

                <div>
                  <strong>{assignment.barber_name}</strong>
                  <p>{assignment.service_name}</p>
                </div>

                <button
                  className={styles.danger}
                  disabled={busy}
                  onClick={() =>
                    removeAssignment(assignment.id)
                  }
                >
                  Убрать
                </button>

              </article>

            ))}

          </section>

        </>

      )}

    </main>

  );
}
