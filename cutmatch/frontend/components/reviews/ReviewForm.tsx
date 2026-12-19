
"use client";

import { useState } from "react";
import type { FormEvent } from "react";

import { api } from "@/lib/api";
import styles from "./reviews.module.css";


type Props = {
  bookingId: number;
  onSuccess: () => void;
  onCancel: () => void;
};

const labels: Record<number, string> = {

  1: "Очень плохо",

  2: "Плохо",

  3: "Нормально",

  4: "Хорошо",

  5: "Отлично",

};


export default function ReviewForm({

  bookingId,

  onSuccess,

  onCancel,

}: Props) {

  const [rating, setRating] =
    useState(5);

  const [comment, setComment] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");


  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    setBusy(true);
    setError("");

    try {

      await api("/ratings/submit/", {

        method: "POST",

        body: JSON.stringify({

          booking: bookingId,

          rating,

          comment: comment.trim(),

        }),

      });

      onSuccess();

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось отправить отзыв."

      );

    } finally {

      setBusy(false);

    }

  }


  return (

    <form
      className={styles.reviewForm}
      onSubmit={handleSubmit}
    >

      <h3>Как прошло обслуживание?</h3>

      <p className={styles.muted}>

        Оцените качество работы мастера.

      </p>


      <div className={styles.starPicker}>

        {[1, 2, 3, 4, 5].map((star) => (

          <button

            key={star}

            type="button"

            disabled={busy}

            aria-label={`Оценка ${star} из 5`}

            aria-pressed={rating === star}

            className={

              star <= rating

                ? styles.selectedStar

                : styles.unselectedStar

            }

            onClick={() => setRating(star)}

          >

            ★

          </button>

        ))}

      </div>


      <strong>{labels[rating]}</strong>


      <textarea

        rows={4}

        maxLength={2000}

        value={comment}

        disabled={busy}

        placeholder="Расскажите о своём посещении..."

        onChange={(event) =>

          setComment(event.target.value)

        }

      />


      <p className={styles.muted}>

        {comment.length} / 2000

      </p>


      {error && (

        <div className="auth-error">

          {error}

        </div>

      )}


      <div className={styles.actions}>

        <button disabled={busy}>

          {busy
            ? "Отправка..."
            : "Опубликовать отзыв"}

        </button>


        <button

          type="button"

          className={styles.secondary}

          disabled={busy}

          onClick={onCancel}

        >

          Отмена

        </button>

      </div>

    </form>

  );

}
