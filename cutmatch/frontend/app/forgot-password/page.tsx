
"use client";

import { useState } from "react";

import type { FormEvent } from "react";

import Link from "next/link";

import { api } from "@/lib/api";

import styles from "../settings/account.module.css";


export default function ForgotPasswordPage() {

  const [email, setEmail] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");


  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    setBusy(true);

    setError("");

    try {

      const data = await api<{ message: string }>(

        "/auth/password-reset/",

        {

          method: "POST",

          body: JSON.stringify({

            email: email.trim(),

          }),

        }

      );

      setMessage(data.message);

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось отправить запрос."

      );

    } finally {

      setBusy(false);

    }

  }


  return (

    <main className={styles.authPage}>

      <div className={styles.authCard}>

        <Link href="/" className="logo">

          CUT<span>MATCH.</span>

        </Link>

        <span className="eyebrow">

          PASSWORD RECOVERY

        </span>

        <h1>Забыли пароль?</h1>

        <p className={styles.muted}>

          Укажите email вашего аккаунта.

          Мы отправим инструкцию по восстановлению доступа.

        </p>


        {error && (

          <div className="auth-error" role="alert">

            {error}

          </div>

        )}


        {message ? (

          <>

            <div className={styles.success} role="status">

              {message}

            </div>

            <p className={styles.muted}>

              Проверьте входящие сообщения

              и папку «Спам».

            </p>

            <Link

              href="/login"

              className="primary-link"

            >

              Вернуться ко входу

            </Link>

          </>

        ) : (

          <form

            className={styles.form}

            onSubmit={handleSubmit}

          >

            <label>

              Email

              <input

                required

                type="email"

                autoComplete="email"

                placeholder="example@mail.com"

                value={email}

                onChange={(event) =>

                  setEmail(event.target.value)

                }

              />

            </label>


            <button disabled={busy}>

              {busy

                ? "Отправка..."

                : "Восстановить пароль"}

            </button>


            <Link

              href="/login"

              className={styles.link}

            >

              Вернуться ко входу

            </Link>

          </form>

        )}

      </div>

    </main>

  );

}
