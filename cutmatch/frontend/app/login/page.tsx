
"use client";

import { useState } from "react";

import type { FormEvent } from "react";

import { useRouter } from "next/navigation";

import Link from "next/link";

import { api } from "@/lib/api";

import styles from "../settings/account.module.css";


export default function LoginPage() {

  const router = useRouter();

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");


  async function handleLogin(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    setBusy(true);

    setError("");

    try {

      await api("/auth/login/", {

        method: "POST",

        body: JSON.stringify({

          email: email.trim(),

          password,

        }),

      });

      router.replace("/profile");

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Неверный email или пароль."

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

          WELCOME BACK

        </span>

        <h1>Вход в аккаунт</h1>

        <p className={styles.muted}>

          Войдите, чтобы пользоваться CutMatch.

        </p>


        {error && (

          <div className="auth-error" role="alert">

            {error}

          </div>

        )}


        <form

          className={styles.form}

          onSubmit={handleLogin}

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


          <label>

            Пароль

            <input

              required

              type={showPassword ? "text" : "password"}

              autoComplete="current-password"

              placeholder="Введите пароль"

              value={password}

              onChange={(event) =>

                setPassword(event.target.value)

              }

            />

          </label>


          <label className={styles.checkbox}>

            <input

              type="checkbox"

              checked={showPassword}

              onChange={(event) =>

                setShowPassword(event.target.checked)

              }

            />

            Показать пароль

          </label>


          <Link

            href="/forgot-password"

            className={styles.link}

          >

            Забыли пароль?

          </Link>


          <button disabled={busy}>

            {busy ? "Вход..." : "Войти"}

          </button>

        </form>


        <p className={styles.muted}>

          Нет аккаунта?{" "}

          <Link

            href="/register"

            className={styles.link}

          >

            Зарегистрироваться

          </Link>

        </p>

      </div>

    </main>

  );

}
