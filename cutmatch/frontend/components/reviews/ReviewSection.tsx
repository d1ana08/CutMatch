
"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import styles from "./reviews.module.css";


type Rating = {
  average: number | null;
  count: number;
  distribution: Record<string, number>;
};

type Review = {
  id: number;
  author_name: string;
  barber_name: string;
  rating: number;
  comment: string;
  created_at: string;
};

type Page<T> = {
  count: number;
  next: string | null;
  results: T[];
};

type Props = {
  type: "barber" | "organization";
  id: number;
};


export default function ReviewSection({
  type,
  id,
}: Props) {

  const [rating, setRating] =
    useState<Rating | null>(null);

  const [reviews, setReviews] =
    useState<Review[]>([]);

  const [filter, setFilter] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [hasNext, setHasNext] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");


  useEffect(() => {

    let active = true;

    setRating(null);

    api<Rating>(`/ratings/${type}/${id}/`)

      .then((data) => {

        if (active) {
          setRating(data);
        }

      })

      .catch((error) => {

        if (active) {
          setError(error.message);
        }

      });

    return () => {
      active = false;
    };

  }, [type, id]);


  useEffect(() => {

    let active = true;

    setLoading(true);
    setError("");
    setReviews([]);

    const params = new URLSearchParams({

      [type]: String(id),

      page: String(page),

    });

    if (filter) {

      params.set("rating", filter);

    }

    api<Page<Review>>(
      `/ratings/?${params.toString()}`
    )

      .then((data) => {

        if (!active) return;

        setReviews(data.results);

        setHasNext(Boolean(data.next));

      })

      .catch((error) => {

        if (active) {
          setError(error.message);
        }

      })

      .finally(() => {

        if (active) {
          setLoading(false);
        }

      });

    return () => {
      active = false;
    };

  }, [type, id, filter, page]);


  return (

    <section className={styles.panel}>

      <span className="eyebrow">
        МНЕНИЯ КЛИЕНТОВ
      </span>

      <h2>Отзывы и рейтинг</h2>


      {rating && (

        <div className={styles.summary}>

          <div className={styles.average}>

            <strong>

              {rating.average !== null
                ? rating.average.toFixed(1)
                : "—"}

            </strong>

            <div className={styles.stars}>

              {"★".repeat(
                Math.round(rating.average || 0)
              )}

              {"☆".repeat(
                5 - Math.round(rating.average || 0)
              )}

            </div>

            <span>

              Отзывов: {rating.count}

            </span>

          </div>


          <div className={styles.distribution}>

            {[5, 4, 3, 2, 1].map((star) => {

              const count =
                rating.distribution[String(star)] || 0;

              const percent = rating.count
                ? count / rating.count * 100
                : 0;

              return (

                <div
                  className={styles.barRow}
                  key={star}
                >

                  <span>{star} ★</span>

                  <div className={styles.track}>

                    <div
                      className={styles.fill}
                      style={{
                        width: `${percent}%`,
                      }}
                    />

                  </div>

                  <span>{count}</span>

                </div>

              );

            })}

          </div>

        </div>

      )}


      <div className={styles.filter}>

        <h3>Отзывы клиентов</h3>

        <select
          value={filter}
          onChange={(event) => {

            setFilter(event.target.value);
            setPage(1);

          }}
        >

          <option value="">
            Все оценки
          </option>

          {[5, 4, 3, 2, 1].map((star) => (

            <option key={star} value={star}>

              {star} ★

            </option>

          ))}

        </select>

      </div>


      {error && (

        <div className="auth-error" role="alert">
          {error}
        </div>

      )}


      {loading && (

        <p>Загрузка отзывов...</p>

      )}


      {!loading && !error && reviews.length === 0 && (

        <div className={styles.empty}>

          Отзывов пока нет.

        </div>

      )}


      {reviews.map((review) => (

        <article
          key={review.id}
          className={styles.review}
        >

          <div className={styles.author}>

            <div className={styles.avatar}>

              {review.author_name
                .charAt(0)
                .toUpperCase()}

            </div>

            <div>

              <strong>{review.author_name}</strong>

              <p>

                {new Date(
                  review.created_at
                ).toLocaleDateString("ru-RU")}

              </p>

            </div>

          </div>


          <div className={styles.stars}>

            {"★".repeat(review.rating)}

            {"☆".repeat(5 - review.rating)}

          </div>


          {type === "organization" && (

            <p className={styles.muted}>

              Мастер: {review.barber_name}

            </p>

          )}


          <p className={styles.comment}>

            {review.comment || "Без комментария."}

          </p>

        </article>

      ))}


      {(page > 1 || hasNext) && (

        <div className={styles.actions}>

          <button
            disabled={loading || page === 1}
            onClick={() => setPage(page - 1)}
          >
            Назад
          </button>

          <button
            disabled={loading || !hasNext}
            onClick={() => setPage(page + 1)}
          >
            Далее
          </button>

        </div>

      )}

    </section>

  );

}
