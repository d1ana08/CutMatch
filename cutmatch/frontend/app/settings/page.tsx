
"use client";

import { useEffect, useState } from "react";

import type { FormEvent } from "react";

import Link from "next/link";

import { api } from "@/lib/api";

import styles from "./account.module.css";


type Account = {

  id: number;

  username: string;

  email: string;

  first_name: string;

  last_name: string;

  phone: string;

};


export default function SettingsPage() {

  const [account, setAccount] =
    useState<Account | null>(null);

  const [oldPassword, setOldPassword] =
    useState("");

  const [newPassword, setNewPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [showPasswords, setShowPasswords] =
    useState(false);

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");


  useEffect(() => {

    let active = true;

    api<Account>("/auth/account/")

      .then((data) => {

        if (active) {
          setAccount(data);
        }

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

  }, []);


  async function saveAccount(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    if (!account) return;

    setBusy(true);

    setError("");

    setMessage("");

    try {

      const updated = await api<Account>(

        "/auth/account/",

        {

          method: "PATCH",

          body: JSON.stringify({

            first_name: account.first_name,

            last_name: account.last_name,

            phone: account.phone,

          }),

        }

      );

      setAccount(updated);

      setMessage("Личные данные сохранены.");

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось сохранить данные."

      );

    } finally {

      setBusy(false);

    }

  }


  async function changePassword(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    setError("");

    setMessage("");

    if (newPassword !== confirmPassword) {

      setError("Новые пароли не совпадают.");

      return;

    }

    setBusy(true);

    try {

      const data = await api<{ message: string }>(

        "/auth/change-password/",

        {

          method: "POST",

          body: JSON.stringify({

            old_password: oldPassword,

            new_password: newPassword,

            new_password_confirm: confirmPassword,

          }),

        }

      );

      setOldPassword("");

      setNewPassword("");

      setConfirmPassword("");

      setMessage(data.message);

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось изменить пароль."

      );

    } finally {

      setBusy(false);

    }

  }


  return (

    <>

      


      <main className="container section">

        <span className="eyebrow">

          ACCOUNT SETTINGS

        </span>

        <h2>Настройки аккаунта</h2>

        <p className="muted">

          Управляйте личными данными и безопасностью.

        </p>


        {error && (

          <div className="auth-error" role="alert">

            {error}

          </div>

        )}


        {message && (

          <div className={styles.success} role="status">

            {message}

          </div>

        )}


        {loading ? (

          <p>Загрузка настроек...</p>

        ) : !account ? (

          <section className={styles.panel}>

            <p>Необходимо войти в аккаунт.</p>

            <Link

              href="/login"

              className="primary-link"

            >

              Войти

            </Link>

          </section>

        ) : (

          <div className={styles.settingsGrid}>

            <section className={styles.panel}>

              <h3>Личные данные</h3>

              <p className={styles.muted}>

                Информация вашего аккаунта CutMatch.

              </p>


              <form

                className={styles.form}

                onSubmit={saveAccount}

              >

                <label>

                  Имя пользователя

                  <input

                    value={account.username}

                    readOnly

                  />

                </label>


                <label>

                  Email

                  <input

                    type="email"

                    value={account.email}

                    readOnly

                  />

                </label>


                <label>

                  Имя

                  <input

                    value={account.first_name}

                    maxLength={150}

                    autoComplete="given-name"

                    onChange={(event) =>

                      setAccount({

                        ...account,

                        first_name: event.target.value,

                      })

                    }

                  />

                </label>


                <label>

                  Фамилия

                  <input

                    value={account.last_name}

                    maxLength={150}

                    autoComplete="family-name"

                    onChange={(event) =>

                      setAccount({

                        ...account,

                        last_name: event.target.value,

                      })

                    }

                  />

                </label>


                <label>

                  Телефон

                  <input

                    type="tel"

                    value={account.phone || ""}

                    autoComplete="tel"

                    onChange={(event) =>

                      setAccount({

                        ...account,

                        phone: event.target.value,

                      })

                    }

                  />

                </label>


                <button disabled={busy}>

                  Сохранить изменения

                </button>

              </form>

            </section>


            <section className={styles.panel}>

              <h3>Безопасность</h3>

              <p className={styles.muted}>

                Изменение пароля вашего аккаунта.

              </p>


              <form

                className={styles.form}

                onSubmit={changePassword}

              >

                <label>

                  Текущий пароль

                  <input

                    required

                    type={showPasswords ? "text" : "password"}

                    autoComplete="current-password"

                    value={oldPassword}

                    onChange={(event) =>

                      setOldPassword(event.target.value)

                    }

                  />

                </label>


                <label>

                  Новый пароль

                  <input

                    required

                    minLength={8}

                    maxLength={128}

                    type={showPasswords ? "text" : "password"}

                    autoComplete="new-password"

                    value={newPassword}

                    onChange={(event) =>

                      setNewPassword(event.target.value)

                    }

                  />

                </label>


                <label>

                  Подтвердите новый пароль

                  <input

                    required

                    minLength={8}

                    maxLength={128}

                    type={showPasswords ? "text" : "password"}

                    autoComplete="new-password"

                    value={confirmPassword}

                    onChange={(event) =>

                      setConfirmPassword(event.target.value)

                    }

                  />

                </label>


                <label className={styles.checkbox}>

                  <input

                    type="checkbox"

                    checked={showPasswords}

                    onChange={(event) =>

                      setShowPasswords(event.target.checked)

                    }

                  />

                  Показать пароли

                </label>


                <p className={styles.muted}>

                  Используйте не менее 8 символов.

                  Избегайте простых и распространённых паролей.

                </p>


                <button disabled={busy}>

                  Изменить пароль

                </button>


                <Link

                  href="/forgot-password"

                  className={styles.link}

                >

                  Не помните текущий пароль?

                </Link>

              </form>

            </section>

          </div>

        )}

      </main>

    </>

  );

}
