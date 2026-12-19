
"use client";

import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";

import Link from "next/link";

import { api } from "@/lib/api";


type User = {

  id: number;

  username: string;

  email: string;

  first_name: string;

  last_name: string;

  phone: string;

  date_joined: string;

};


type Page<T> = {

  count: number;

  results: T[];

  next: string | null;

};


type Invitation = {

  id: number;

  status: string;

};


async function getPendingInvitations() {

  let page = 1;

  let count = 0;

  while (true) {

    const data = await api<Page<Invitation>>(

      `/invitations/received/?page=${page}`

    );

    count += data.results.filter(

      (item) => item.status === "pending"

    ).length;

    if (!data.next) {

      return count;

    }

    page++;

  }

}


export default function ProfilePage() {

  const router = useRouter();

  const [user, setUser] =
    useState<User | null>(null);

  const [isBarber, setIsBarber] =
    useState(false);

  const [isAdmin, setIsAdmin] =
    useState(false);

  const [invitations, setInvitations] =
    useState(0);

  const [unread, setUnread] =
    useState(0);

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");


  useEffect(() => {

    async function load() {

      try {

        const account = await api<User>(

          "/auth/account/"

        );

        setUser(account);


        const [

          barberResult,

          invitationResult,

          notificationResult,

          adminResult,

        ] = await Promise.allSettled([

          api<Page<{ id: number }>>(

            "/barber/profiles/"

          ),

          getPendingInvitations(),

          api<{ count: number }>(

            "/notifications/unread-count/"

          ),

          api<{ is_superuser: boolean }>(

            "/platform-admin/access/"

          ),

        ]);


        if (barberResult.status === "fulfilled") {

          setIsBarber(barberResult.value.count > 0);

        }


        if (invitationResult.status === "fulfilled") {

          setInvitations(invitationResult.value);

        }


        if (notificationResult.status === "fulfilled") {

          setUnread(notificationResult.value.count);

        }


        if (adminResult.status === "fulfilled") {

          setIsAdmin(adminResult.value.is_superuser);

        }

      } catch (error) {

        setError(

          error instanceof Error

            ? error.message

            : "Не удалось загрузить профиль."

        );

      } finally {

        setLoading(false);

      }

    }

    load();

  }, []);


  async function logout() {

    setBusy(true);

    setError("");

    try {

      await api("/auth/logout/", {

        method: "POST",

      });

      router.replace("/login");

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось выйти."

      );

    } finally {

      setBusy(false);

    }

  }


  if (loading) {

    return (

      <main className="auth-page">

        Загрузка профиля...

      </main>

    );

  }


  if (!user) {

    return (

      <main className="auth-page">

        <div className="auth-card">

          <h1>Войдите в аккаунт</h1>

          <p>{error}</p>

          <Link

            href="/login"

            className="primary-link"

          >

            Войти

          </Link>

        </div>

      </main>

    );

  }


  const sections = [

    {

      title: "Мои записи",

      description:
        "Бронирования, переносы и история посещений.",

      href: "/bookings",

    },

    {

      title: "Мой бизнес",

      description:
        "Организации, сотрудники и услуги.",

      href: "/dashboard",

    },

    {

      title: "Приглашения",

      description:
        `Ожидают ответа: ${invitations}`,

      href: "/invitations",

    },

    {

      title: "Уведомления",

      description:
        `Непрочитанных сообщений: ${unread}`,

      href: "/notifications",

    },

    {

      title: "Настройки аккаунта",

      description:
        "Личные данные и безопасность аккаунта.",

      href: "/settings",

    },

  ];


  if (isBarber) {

    sections.push({

      title: "Кабинет мастера",

      description:
        "Рабочие записи, услуги и расписание.",

      href: "/barber-dashboard",

    });

  }


  if (isAdmin) {

    sections.push({

      title: "Super Admin",

      description:
        "Управление платформой CutMatch.",

      href: "/platform-admin",

    });

  }


  return (

    <>

      <div className="context-actions"><button

              disabled={busy}

              onClick={logout}

            >

              {busy ? "Выход..." : "Выйти"}

            </button></div>


      <main className="container profile-page">

        <span className="eyebrow">

          ЛИЧНЫЙ КАБИНЕТ

        </span>

        <h2>Мой профиль</h2>


        {error && (

          <div className="auth-error" role="alert">

            {error}

          </div>

        )}


        <div className="profile-card">

          <div className="profile-avatar">

            {(user.first_name || user.username)

              .charAt(0)

              .toUpperCase()}

          </div>

          <h2>

            {user.first_name || user.username}

            {" "}

            {user.last_name}

          </h2>

          <p>@{user.username}</p>


          <div className="profile-fields">

            <div>

              <span>ID пользователя</span>

              <strong>#{user.id}</strong>

            </div>

            <div>

              <span>Email</span>

              <strong>{user.email}</strong>

            </div>

            <div>

              <span>Телефон</span>

              <strong>

                {user.phone || "Не указан"}

              </strong>

            </div>

            <div>

              <span>Дата регистрации</span>

              <strong>

                {user.date_joined

                  ? new Date(user.date_joined)

                      .toLocaleDateString("ru-RU")

                  : "—"}

              </strong>

            </div>

          </div>


          <Link

            href="/settings"

            className="primary-link"

            style={{

              display: "inline-block",

              marginTop: 20,

            }}

          >

            Редактировать профиль

          </Link>

        </div>


        <section className="section">

          <h2>Мои возможности</h2>

          <div className="features">

            {sections.map((section, index) => (

              <article key={section.href}>

                <span>

                  {String(index + 1).padStart(2, "0")}

                </span>

                <h3>{section.title}</h3>

                <p>{section.description}</p>

                <Link

                  href={section.href}

                  className="primary-link"

                  style={{

                    display: "inline-block",

                    marginTop: 20,

                  }}

                >

                  Открыть

                </Link>

              </article>

            ))}

          </div>

        </section>

      </main>

    </>

  );

}
