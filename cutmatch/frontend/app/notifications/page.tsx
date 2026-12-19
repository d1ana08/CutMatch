
"use client";

import { useEffect, useState } from "react";

import { useRouter } from "next/navigation";



import { api } from "@/lib/api";

import styles from "@/components/notifications/notifications.module.css";


type Notification = {

  id: number;

  type: string;

  title: string;

  message: string;

  link: string;

  is_read: boolean;

  created_at: string;

  read_at: string | null;

};


type Page<T> = {

  count: number;

  results: T[];

  next: string | null;

};


const types: Record<string, string> = {

  booking: "Бронирования",

  invitation: "Приглашения",

  organization: "Организации",

  review: "Отзывы",

  system: "Системные",

};


function NotificationIcon({ type }: { type: string }) {

  return (

    <svg

      width="23"

      height="23"

      viewBox="0 0 24 24"

      fill="none"

      stroke="currentColor"

      strokeWidth="1.7"

      strokeLinecap="round"

      strokeLinejoin="round"

      aria-hidden="true"

    >

      {type === "booking" ? (

        <>

          <rect x="3" y="5" width="18" height="16" rx="2" />

          <path d="M16 3v4M8 3v4M3 11h18" />

          <path d="m9 16 2 2 4-4" />

        </>

      ) : type === "invitation" ? (

        <>

          <rect x="3" y="5" width="18" height="14" rx="2" />

          <path d="m3 7 9 6 9-6" />

        </>

      ) : type === "organization" ? (

        <>

          <rect x="5" y="3" width="14" height="18" rx="2" />

          <path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M12 21v-3" />

        </>

      ) : type === "review" ? (

        <path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9Z" />

      ) : (

        <>

          <circle cx="12" cy="12" r="9" />

          <path d="M12 11v5M12 8h.01" />

        </>

      )}

    </svg>

  );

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


export default function NotificationsPage() {

  const router = useRouter();

  const [items, setItems] =
    useState<Notification[]>([]);

  const [unreadOnly, setUnreadOnly] =
    useState(false);

  const [type, setType] =
    useState("");

  const [unreadCount, setUnreadCount] =
    useState(0);

  const [page, setPage] =
    useState(1);

  const [count, setCount] =
    useState(0);

  const [hasNext, setHasNext] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");


  async function loadNotifications(

    selectedPage = 1,

    unread = unreadOnly,

    selectedType = type

  ) {

    setLoading(true);

    setError("");

    try {

      const params = new URLSearchParams({

        page: String(selectedPage),

      });

      if (unread) {

        params.set("unread", "true");

      }

      if (selectedType) {

        params.set("type", selectedType);

      }

      const [data, unreadData] =
        await Promise.all([

          api<Page<Notification>>(

            `/notifications/?${params.toString()}`

          ),

          api<{ count: number }>(

            "/notifications/unread-count/"

          ),

        ]);

      setItems(data.results);

      setCount(data.count);

      setHasNext(Boolean(data.next));

      setUnreadCount(unreadData.count);

      setPage(selectedPage);

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось загрузить уведомления."

      );

    } finally {

      setLoading(false);

    }

  }


  useEffect(() => {

    loadNotifications(1, false, "");

  }, []);


  async function markRead(item: Notification) {

    setBusy(true);

    setError("");

    try {

      if (!item.is_read) {

        await api(

          `/notifications/${item.id}/mark-read/`,

          { method: "POST" }

        );

        window.dispatchEvent(

          new Event("notifications-updated")

        );

        await loadNotifications(1);

      }

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось обновить уведомление."

      );

    } finally {

      setBusy(false);

    }

  }


  async function openNotification(
    item: Notification
  ) {

    setBusy(true);

    setError("");

    try {

      if (!item.is_read) {

        await api(

          `/notifications/${item.id}/mark-read/`,

          { method: "POST" }

        );

        window.dispatchEvent(

          new Event("notifications-updated")

        );

      }

      if (

        item.link.startsWith("/") &&

        !item.link.startsWith("//") &&

        !item.link.includes("\\")

      ) {

        router.push(item.link);

      } else {

        await loadNotifications(1);

      }

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось открыть уведомление."

      );

    } finally {

      setBusy(false);

    }

  }


  async function markAllRead() {

    setBusy(true);

    setError("");

    try {

      await api(

        "/notifications/mark-all-read/",

        { method: "POST" }

      );

      window.dispatchEvent(

        new Event("notifications-updated")

      );

      await loadNotifications(1);

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось обновить уведомления."

      );

    } finally {

      setBusy(false);

    }

  }


  return (

    <>

      


      <main className="container section">

        <div className={styles.heading}>

          <div>

            <span className="eyebrow">

              NOTIFICATION CENTER

            </span>

            <h2>Уведомления</h2>

            <p className="muted">

              Непрочитанных: {unreadCount}

            </p>

          </div>


          <button

            disabled={busy || loading || unreadCount === 0}

            onClick={markAllRead}

          >

            Отметить все прочитанными

          </button>

        </div>


        <section className={styles.panel}>

          <div className={styles.filters}>

            <button

              disabled={busy || loading}

              className={

                !unreadOnly

                  ? styles.activeTab

                  : styles.secondary

              }

              onClick={() => {

                setUnreadOnly(false);

                loadNotifications(1, false, type);

              }}

            >

              Все

            </button>


            <button

              disabled={busy || loading}

              className={

                unreadOnly

                  ? styles.activeTab

                  : styles.secondary

              }

              onClick={() => {

                setUnreadOnly(true);

                loadNotifications(1, true, type);

              }}

            >

              Непрочитанные ({unreadCount})

            </button>


            <select

              value={type}

              disabled={busy || loading}

              aria-label="Тип уведомления"

              onChange={(event) => {

                setType(event.target.value);

                loadNotifications(

                  1,

                  unreadOnly,

                  event.target.value

                );

              }}

            >

              <option value="">

                Все категории

              </option>

              {Object.entries(types).map(

                ([key, label]) => (

                  <option key={key} value={key}>

                    {label}

                  </option>

                )

              )}

            </select>


            <button

              className={styles.secondary}

              disabled={busy || loading}

              onClick={() => loadNotifications(page)}

            >

              Обновить

            </button>

          </div>


          {error && (

            <div className="auth-error" role="alert">

              {error}

            </div>

          )}


          {loading && (

            <p className={styles.loading}>

              Загрузка уведомлений...

            </p>

          )}


          {!loading && !error && items.length === 0 && (

            <div className={styles.empty}>

              <NotificationIcon type="system" />

              <h3>Уведомлений пока нет</h3>

              <p>

                Новые события будут отображаться здесь.

              </p>

            </div>

          )}


          {!loading && items.map((item) => (

            <article

              key={item.id}

              className={

                `${styles.notification} ${

                  !item.is_read ? styles.unread : ""

                }`

              }

            >

              <div className={styles.eventIcon}>

                <NotificationIcon type={item.type} />

              </div>


              <div className={styles.info}>

                <div className={styles.notificationTitle}>

                  <strong>{item.title}</strong>

                  {!item.is_read && (

                    <span

                      className={styles.dot}

                      aria-label="Непрочитанное"

                    />

                  )}

                </div>

                <p>{item.message}</p>

                <small>

                  {types[item.type] || item.type}

                  {" · "}

                  {formatDate(item.created_at)}

                </small>

                <div className={styles.actions}>

                  {item.link && (

                    <button

                      className={styles.secondary}

                      disabled={busy}

                      onClick={() => openNotification(item)}

                    >

                      Подробнее

                    </button>

                  )}

                  {!item.is_read && (

                    <button

                      className={styles.readButton}

                      disabled={busy}

                      onClick={() => markRead(item)}

                    >

                      Отметить прочитанным

                    </button>

                  )}

                </div>

              </div>

            </article>

          ))}


          {!loading && (page > 1 || hasNext) && (

            <div className={styles.pagination}>

              <button

                disabled={busy || page === 1}

                onClick={() =>

                  loadNotifications(page - 1)

                }

              >

                Назад

              </button>

              <span>

                Страница {page} · Всего {count}

              </span>

              <button

                disabled={busy || !hasNext}

                onClick={() =>

                  loadNotifications(page + 1)

                }

              >

                Далее

              </button>

            </div>

          )}

        </section>

      </main>

    </>

  );

}
