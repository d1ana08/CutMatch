
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { api } from "@/lib/api";
import styles from "./dashboard.module.css";


type User = {
  id: number;
  username: string;
  email: string;
  first_name: string;
};

type Organization = {
  id: number;
  name: string;
  slug: string;
  type: string;
  description: string;
  city: string;
  district: string;
  address: string;
  phone: string;
  status: string;
};

type OrganizationResponse = {
  count: number;
  next: string | null;
  results: Organization[];
};

const initialForm = {
  name: "",
  type: "barbershop",
  description: "",
  city: "Бишкек",
  district: "",
  address: "",
  phone: "",
};

const statusNames: Record<string, string> = {
  pending: "На модерации",
  active: "Активный",
  blocked: "Заблокирован",
};


export default function DashboardPage() {

  const [user, setUser] = useState<User | null>(null);

  const [organizations, setOrganizations] =
    useState<Organization[]>([]);

  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);

  const [showForm, setShowForm] = useState(false);

  const [editingId, setEditingId] =
    useState<number | null>(null);

  const [error, setError] = useState("");

  const [message, setMessage] = useState("");


  async function loadOrganizations() {

    let page = 1;
    let hasNext = true;

    const items: Organization[] = [];

    while (hasNext) {

      const data = await api<OrganizationResponse>(
        `/my-organizations/?page=${page}`
      );

      items.push(...data.results);

      hasNext = Boolean(data.next);

      page += 1;
    }

    setOrganizations(items);
  }


  useEffect(() => {

    async function loadData() {

      try {

        const account = await api<User>(
          "/auth/me/"
        );

        setUser(account);

        await loadOrganizations();

      } catch (error) {

        setError(
          error instanceof Error
            ? error.message
            : "Не удалось загрузить кабинет."
        );

      } finally {

        setLoading(false);

      }
    }

    loadData();

  }, []);


  function changeField(name: string, value: string) {

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

  }


  function openCreateForm() {

    setEditingId(null);

    setForm(initialForm);

    setError("");

    setMessage("");

    setShowForm(true);

  }


  function openEditForm(organization: Organization) {

    setEditingId(organization.id);

    setForm({
      name: organization.name,
      type: organization.type,
      description: organization.description,
      city: organization.city,
      district: organization.district,
      address: organization.address,
      phone: organization.phone,
    });

    setShowForm(true);

    setError("");

    setMessage("");

  }


  async function saveOrganization(
    event: React.FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    setBusy(true);

    setError("");

    setMessage("");

    try {

      if (editingId !== null) {

        const payload = {
          name: form.name,
          description: form.description,
          city: form.city,
          district: form.district,
          address: form.address,
          phone: form.phone,
        };

        await api(
          `/my-organizations/${editingId}/`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

      } else {

        await api("/my-organizations/", {
          method: "POST",
          body: JSON.stringify(form),
        });

      }

      setMessage(
        editingId !== null
          ? "Изменения сохранены."
          : "Организация создана и отправлена на модерацию."
      );

      setShowForm(false);

      setForm(initialForm);

      setEditingId(null);

      await loadOrganizations();

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Не удалось сохранить организацию."
      );

    } finally {

      setBusy(false);

    }

  }


  if (loading) {

    return (
      <main className="container section">
        Загрузка панели управления...
      </main>
    );

  }


  if (!user) {

    return (
      <main className="auth-page">

        <div className="auth-card">

          <h1>Войдите в аккаунт</h1>

          <p>
            Для управления бизнесом необходим аккаунт.
          </p>

          {error && (
            <div className="auth-error">
              {error}
            </div>
          )}

          <Link href="/login" className="primary-link">
            Войти
          </Link>

        </div>

      </main>
    );

  }


  return (

    <div className={styles.dashboard} data-cutmatch-workspace>

      <aside className={styles.sidebar} data-workspace-sidebar>

        <Link href="/" className="logo">
          CUT<span>MATCH.</span>
        </Link>

        <span className={styles.subtitle}>
          BUSINESS PLATFORM
        </span>

        <div className={styles.account}>

          <div className={styles.avatar}>
            {(user.first_name || user.username)
              .charAt(0)
              .toUpperCase()}
          </div>

          <div>
            <strong>
              {user.first_name || user.username}
            </strong>
            <p>Аккаунт бизнеса</p>
          </div>

        </div>

        <nav className={styles.menu}>

          <Link
            href="/dashboard"
            className={styles.activeLink}
          >
            Обзор бизнеса
          </Link>

          <Link href="/dashboard/analytics">Аналитика</Link>
          <Link href="/dashboard/team">Команда</Link>
          <Link href="/dashboard/manage">Мастера и услуги</Link>
          <Link href="/dashboard/schedule">Расписание</Link>
          <Link href="/dashboard/calendar">Календарь записей</Link>
          <Link href="/invitations">Приглашения</Link>
          <Link href="/media">Фотографии</Link>
          <Link href="/profile">
            Мой профиль
          </Link>

          <Link href="/bookings">
            Записи
          </Link>

          <Link href="/">
            Каталог мастеров
          </Link>

        </nav>

      </aside>


      <main className={styles.main}>

        <header className={styles.topbar}>

          <div>

            <span className="eyebrow">
              ПАНЕЛЬ УПРАВЛЕНИЯ
            </span>

            <h2>Мой бизнес</h2>

            <p>
              Управляйте своими организациями
            </p>

          </div>

          <button
            disabled={busy}
            onClick={openCreateForm}
          >
            + Создать организацию
          </button>

        </header>


        <section className={styles.stats}>

          <article className={styles.statCard}>

            <span>Всего организаций</span>

            <strong>
              {organizations.length}
            </strong>

          </article>

          <article className={styles.statCard}>

            <span>Активные</span>

            <strong>
              {
                organizations.filter(
                  (item) => item.status === "active"
                ).length
              }
            </strong>

          </article>

          <article className={styles.statCard}>

            <span>На модерации</span>

            <strong>
              {
                organizations.filter(
                  (item) => item.status === "pending"
                ).length
              }
            </strong>

          </article>

          <article className={styles.statCard}>

            <span>Заблокированные</span>

            <strong>
              {
                organizations.filter(
                  (item) => item.status === "blocked"
                ).length
              }
            </strong>

          </article>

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


        {showForm && (

          <section className={styles.formCard}>

            <h3>

              {editingId !== null
                ? "Редактирование организации"
                : "Новая организация"}

            </h3>

            <form
              className={styles.form}
              onSubmit={saveOrganization}
            >

              <label>

                Название организации

                <input
                  required
                  maxLength={150}
                  value={form.name}
                  onChange={(e) =>
                    changeField("name", e.target.value)
                  }
                />

              </label>


              <label>

                Тип бизнеса

                <select
                  value={form.type}
                  disabled={editingId !== null}
                  onChange={(e) =>
                    changeField("type", e.target.value)
                  }
                >

                  <option value="barbershop">
                    Барбершоп
                  </option>

                  <option value="private">
                    Частный мастер
                  </option>

                </select>

              </label>


              <label>

                Город

                <input
                  required
                  maxLength={100}
                  value={form.city}
                  onChange={(e) =>
                    changeField("city", e.target.value)
                  }
                />

              </label>


              <label>

                Район

                <input
                  maxLength={100}
                  value={form.district}
                  onChange={(e) =>
                    changeField(
                      "district",
                      e.target.value
                    )
                  }
                />

              </label>


              <label>

                Адрес

                <input
                  required
                  maxLength={255}
                  value={form.address}
                  onChange={(e) =>
                    changeField(
                      "address",
                      e.target.value
                    )
                  }
                />

              </label>


              <label>

                Телефон

                <input
                  type="tel"
                  maxLength={20}
                  placeholder="+996"
                  value={form.phone}
                  onChange={(e) =>
                    changeField(
                      "phone",
                      e.target.value
                    )
                  }
                />

              </label>


              <label className={styles.fullWidth}>

                Описание

                <textarea
                  rows={4}
                  maxLength={3000}
                  value={form.description}
                  onChange={(e) =>
                    changeField(
                      "description",
                      e.target.value
                    )
                  }
                />

              </label>


              <div className={styles.actions}>

                <button disabled={busy}>

                  {busy
                    ? "Сохранение..."
                    : "Сохранить"}

                </button>

                <button
                  type="button"
                  disabled={busy}
                  className={styles.secondary}
                  onClick={() => setShowForm(false)}
                >
                  Отмена
                </button>

              </div>

            </form>

          </section>

        )}


        <section className={styles.organizations}>

          <h3>Мои организации</h3>

          {organizations.length === 0 && (

            <div className={styles.empty}>

              <h3>У вас пока нет организаций</h3>

              <p>
                Создайте барбершоп или подключитесь
                как частный мастер.
              </p>

              <button
                disabled={busy}
                onClick={openCreateForm}
              >
                Подключить бизнес
              </button>

            </div>

          )}


          <div className={styles.organizationGrid}>

            {organizations.map((organization) => (

              <article
                className={styles.organizationCard}
                key={organization.id}
              >

                <div className={styles.cardHeader}>

                  <div className={styles.businessAvatar}>
                    {organization.name
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <span
                    className={
                      organization.status === "active"
                        ? styles.active
                        : organization.status === "blocked"
                          ? styles.blocked
                          : styles.pending
                    }
                  >

                    {statusNames[organization.status] ||
                      organization.status}

                  </span>

                </div>

                <h3>{organization.name}</h3>

                <p>
                  {
                    organization.type === "private"
                      ? "Частный мастер"
                      : "Барбершоп"
                  }
                </p>

                <p>
                  {organization.city},
                  {" "}
                  {organization.address}
                </p>

                <p>{organization.phone}</p>

                <p>{organization.description}</p>

                <button
                  disabled={busy}
                  className={styles.secondary}
                  onClick={() =>
                    openEditForm(organization)
                  }
                >
                  Редактировать
                </button>

              </article>

            ))}

          </div>

        </section>

      </main>

    </div>

  );

}
