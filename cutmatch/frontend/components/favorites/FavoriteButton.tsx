
"use client";

import { useState } from "react";

import { useRouter } from "next/navigation";

import {
  useFavorites,
} from "./FavoritesProvider";

import type {
  FavoriteType,
} from "./FavoritesProvider";

import styles from "./favorites.module.css";


type Props = {

  type: FavoriteType;

  targetId: number;

};


export default function FavoriteButton({

  type,

  targetId,

}: Props) {

  const router = useRouter();

  const {

    ready,

    authorized,

    isFavorite,

    toggleFavorite,

  } = useFavorites();

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const selected = isFavorite(type, targetId);


  async function handleClick() {

    if (!ready || busy) return;

    if (!authorized) {

      router.push("/login");

      return;

    }

    setBusy(true);

    setError("");

    try {

      await toggleFavorite(type, targetId);

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось обновить избранное."

      );

    } finally {

      setBusy(false);

    }

  }


  const label = selected

    ? "Удалить из избранного"

    : "Добавить в избранное";


  return (

    <div className={styles.favoriteControl}>

      <button

        type="button"

        disabled={busy || !ready}

        aria-label={label}

        aria-pressed={selected}

        title={label}

        className={`${styles.heartButton} ${

          selected ? styles.selectedHeart : ""

        }`}

        onClick={handleClick}

      >

        <svg

          width="23"

          height="23"

          viewBox="0 0 24 24"

          fill={selected ? "currentColor" : "none"}

          stroke="currentColor"

          strokeWidth="1.8"

          strokeLinecap="round"

          strokeLinejoin="round"

          aria-hidden="true"

        >

          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />

        </svg>

      </button>

      {error && (

        <span

          className={styles.buttonError}

          role="alert"

        >

          {error}

        </span>

      )}

    </div>

  );

}
