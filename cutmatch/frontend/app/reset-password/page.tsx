
"use client";

import { Suspense, useState } from "react";

import type { FormEvent } from "react";

import { useSearchParams } from "next/navigation";

import Link from "next/link";

import { api } from "@/lib/api";

import styles from "../settings/account.module.css";


function ResetPasswordForm() {

  const params = useSearchParams();

  const uid = params.get("uid") || "";

  const token = params.get("token") || "";


  const [password, setPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState(false);


  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    setError("");

    if (password !== confirmPassword) {

      setError("Пароли не совпадают.");

      return;

    }

    setBusy(true);

    try {

      await api("/auth/password-reset-confirm/", {

        method: "POST",

        body: JSON.stringify({

          uid,

          token,

          new_password: password,

          new_password_confirm: confirmPassword,

        }),

      });

      setSuccess(true);

      setPassword("");

      setConfirmPassword("");

      window.history.replaceState(

        null,

        "",

        "/reset-password"

      );

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось восстановить пароль."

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

          NEW PASSWORD

        </span>


        {success ? (

          <>

            <h1>Пароль изменён</h1>

            <div className={styles.success}>

              Теперь вы можете войти

              с новым паролем.

            </div>

            <Link

              href="/login"

              className="primary-link"

            >

              Войти в аккаунт

            </Link>

          </>

        ) : !uid || !token ? (

          <>

            <h1>Ссылка недействительна</h1>

            <p className={styles.muted}>

              Запросите новую ссылку

              для восстановления доступа.

            </p>

            <Link

              href="/forgot-password"

              className="primary-link"

            >

              Получить новую ссылку

            </Link>

          </>

        ) : (

          <>

            <h1>Новый пароль</h1>

            <p className={styles.muted}>

              Придумайте надёжный пароль.

            </p>


            {error && (

              <div className="auth-error" role="alert">

                {error}

              </div>

            )}


            <form

              className={styles.form}

              onSubmit={handleSubmit}

            >

              <label>

                Новый пароль

                <input

                  required

                  minLength={8}

                  maxLength={128}

                  autoComplete="new-password"

                  type={showPassword ? "text" : "password"}

                  value={password}

                  onChange={(event) =>

                    setPassword(event.target.value)

                  }

                />

              </label>


              <label>

                Подтвердите пароль

                <input

                  required

                  minLength={8}

                  maxLength={128}

                  autoComplete="new-password"

                  type={showPassword ? "text" : "password"}

                  value={confirmPassword}

                  onChange={(event) =>

                    setConfirmPassword(event.target.value)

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


              <button disabled={busy}>

                {busy

                  ? "Сохранение..."

                  : "Установить пароль"}

              </button>


              <Link

                href="/forgot-password"

                className={styles.link}

              >

                Запросить новую ссылку

              </Link>

            </form>

          </>

        )}

      </div>

    </main>

  );

}


export default function ResetPasswordPage() {

  return (

    <Suspense fallback={<p>Загрузка...</p>}>

      <ResetPasswordForm />

    </Suspense>

  );

}
