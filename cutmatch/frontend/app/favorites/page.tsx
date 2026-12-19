
"use client";

import { useEffect, useState } from "react";

import Link from "next/link";

import { api } from "@/lib/api";

import { useFavorites } from
  "@/components/favorites/FavoritesProvider";

import type { FavoriteType } from
  "@/components/favorites/FavoritesProvider";

import styles from
  "@/components/favorites/favorites.module.css";


type Favorite = {

  id: number;

  type: FavoriteType;

  target_id: number;

  name: string;

  subtitle: string;

  address: string;

  image_url: string | null;

  created_at: string;

};


type Page<T> = {

  count: number;

  results: T[];

  next: string | null;

  previous: string | null;

};


type Tab = "all" | FavoriteType;


export default function FavoritesPage() {

  const {

    authorized,

    ready,

    favorites,

    reload,

  } = useFavorites();

  const [items, setItems] = useState<Favorite[]>([]);

  const [tab, setTab] = useState<Tab>("all");

  const [page, setPage] = useState(1);

  const [count, setCount] = useState(0);

  const [hasNext, setHasNext] = useState(false);

  const [loading, setLoading] = useState(true);

  const [busyId, setBusyId] =
    useState<number | null>(null);

  const [error, setError] = useState("");

  const [refresh, setRefresh] = useState(0);


  useEffect(() => {

    if (!ready || !authorized) return;

    let active = true;

    const controller = new AbortController();

    async function load() {

      setLoading(true);

      setError("");

      const params = new URLSearchParams({

        page: String(page),

      });

      if (tab !== "all") {

        params.set("type", tab);

      }

      try {

        const data = await api<Page<Favorite>>(

          `/favorites/?${params.toString()}`,

          { signal: controller.signal }

        );

        if (!active) return;

        setItems(data.results);

        setCount(data.count);

        setHasNext(Boolean(data.next));

      } catch (error) {

        if (!active) return;

        setItems([]);

        setCount(0);

        setHasNext(false);

        setError(

          error instanceof Error

            ? error.message

            : "Не удалось загрузить избранное."

        );

      } finally {

        if (active) setLoading(false);

      }

    }

    load();

    return () => {

      active = false;

      controller.abort();

    };

  }, [ready, authorized, tab, page, refresh]);


  function changeTab(value: Tab) {

    setTab(value);

    setPage(1);

  }


  async function removeFavorite(item: Favorite) {

    setBusyId(item.id);

    setError("");

    try {

      await api(

        `/favorites/${item.id}/`,

        {
          method: "DELETE",
        }

      );

      setItems((previous) =>

        previous.filter(

          (favorite) => favorite.id !== item.id

        )

      );

      setPage(1);

      setRefresh((previous) => previous + 1);

      await reload();

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось удалить объект."

      );

    } finally {

      setBusyId(null);

    }

  }


  return (

    <>

      


      <main className="container section">

        <span className="eyebrow">

          MY FAVORITES

        </span>

        <h2>Избранное</h2>

        <p className="muted">

          Ваши любимые мастера и барбершопы.

        </p>


        {!ready ? (

          <p>Загрузка...</p>

        ) : !authorized ? (

          <section className={styles.empty}>

            <h3>Войдите в аккаунт</h3>

            <p>

              Чтобы сохранять любимых мастеров,

              необходимо авторизоваться.

            </p>

            <Link

              href="/login"

              className="primary-link"

            >

              Войти

            </Link>

          </section>

        ) : (

          <>

            <section className={styles.stats}>

              <article>

                <span>Всего сохранено</span>

                <strong>

                  {favorites.barbers.length +

                    favorites.organizations.length}

                </strong>

              </article>

              <article>

                <span>Мастера</span>

                <strong>

                  {favorites.barbers.length}

                </strong>

              </article>

              <article>

                <span>Барбершопы</span>

                <strong>

                  {favorites.organizations.length}

                </strong>

              </article>

            </section>


            <div className={styles.tabs}>

              {([

                ["all", "Все"],

                ["barber", "Мастера"],

                ["organization", "Барбершопы"],

              ] as [Tab, string][]).map(

                ([key, label]) => (

                  <button

                    key={key}

                    disabled={busyId !== null || loading}

                    aria-pressed={tab === key}

                    className={

                      tab === key

                        ? styles.activeTab

                        : styles.secondary

                    }

                    onClick={() => changeTab(key)}

                  >

                    {label}

                  </button>

                )

              )}

            </div>


            {error && (

              <div className="auth-error" role="alert">

                {error}

              </div>

            )}


            {loading ? (

              <p>Загрузка избранного...</p>

            ) : items.length === 0 ? (

              <section className={styles.empty}>

                <span className={styles.emptyHeart}>

                  ♡

                </span>

                <h3>

                  {error

                    ? "Не удалось загрузить данные"

                    : "Здесь пока ничего нет"}

                </h3>

                <p>

                  Сохраняйте понравившихся мастеров

                  и возвращайтесь к ним в любое время.

                </p>

                <Link

                  href="/"

                  className="primary-link"

                >

                  Найти мастера

                </Link>

              </section>

            ) : (

              <div className={styles.grid}>

                {items.map((item) => (

                  <article

                    key={item.id}

                    className={styles.card}

                  >

                    <div className={styles.cover}>

                      {item.image_url ? (

                        <img

                          src={item.image_url}

                          alt={item.name}

                          loading="lazy"

                        />

                      ) : (

                        <strong>

                          {item.name

                            .slice(0, 2)

                            .toUpperCase()}

                        </strong>

                      )}


                      <button

                        type="button"

                        disabled={busyId !== null}

                        title="Удалить из избранного"

                        aria-label={`Удалить ${item.name}`}

                        className={styles.removeButton}

                        onClick={() => removeFavorite(item)}

                      >

                        {busyId === item.id ? "…" : "♥"}

                      </button>

                    </div>


                    <div className={styles.cardBody}>

                      <span className="eyebrow">

                        {item.type === "barber"

                          ? "МАСТЕР"

                          : "ОРГАНИЗАЦИЯ"}

                      </span>

                      <h3>{item.name}</h3>

                      <p>{item.subtitle}</p>

                      <p>{item.address}</p>


                      <Link

                        className="primary-link"

                        href={

                          item.type === "barber"

                            ? `/barbers/${item.target_id}`

                            : `/organizations/${item.target_id}`

                        }

                      >

                        {item.type === "barber"

                          ? "Записаться"

                          : "Подробнее"}

                      </Link>

                    </div>

                  </article>

                ))}

              </div>

            )}


            {!loading && (page > 1 || hasNext) && (

              <div className={styles.pagination}>

                <button

                  disabled={page <= 1 || busyId !== null}

                  onClick={() =>

                    setPage((previous) => previous - 1)

                  }

                >

                  Назад

                </button>

                <span>

                  Страница {page} · Всего {count}

                </span>

                <button

                  disabled={!hasNext || busyId !== null}

                  onClick={() =>

                    setPage((previous) => previous + 1)

                  }

                >

                  Далее

                </button>

              </div>

            )}

          </>

        )}

      </main>

    </>

  );

}
