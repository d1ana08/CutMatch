
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import { api } from "@/lib/api";


export default function RegisterPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    username: "",
    email: "",
    first_name: "",
    last_name: "",
    phone: "",
    password: "",
    password_confirm: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function changeField(name: string, value: string) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");

    if (form.password !== form.password_confirm) {
      setError("Пароли не совпадают.");
      return;
    }

    setLoading(true);

    try {
      await api("/auth/register/", {
        method: "POST",
        body: JSON.stringify(form),
      });

      router.push("/login");

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Ошибка регистрации."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">

      <div className="auth-card">

        <Link href="/" className="logo">
          CUT<span>MATCH.</span>
        </Link>

        <h1>Создать аккаунт</h1>

        <p className="auth-description">
          Присоединяйся к CutMatch
        </p>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>

          <label>
            Имя
            <input
              required
              autoComplete="given-name"
              value={form.first_name}
              onChange={(e) =>
                changeField("first_name", e.target.value)
              }
            />
          </label>

          <label>
            Фамилия
            <input
              required
              autoComplete="family-name"
              value={form.last_name}
              onChange={(e) =>
                changeField("last_name", e.target.value)
              }
            />
          </label>

          <label>
            Имя пользователя
            <input
              required
              autoComplete="username"
              value={form.username}
              onChange={(e) =>
                changeField("username", e.target.value)
              }
            />
          </label>

          <label>
            Электронная почта
            <input
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(e) =>
                changeField("email", e.target.value)
              }
            />
          </label>

          <label>
            Номер телефона
            <input
              type="tel"
              autoComplete="tel"
              placeholder="+996"
              value={form.phone}
              onChange={(e) =>
                changeField("phone", e.target.value)
              }
            />
          </label>

          <label>
            Пароль
            <input
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) =>
                changeField("password", e.target.value)
              }
            />
          </label>

          <label>
            Повторите пароль
            <input
              type="password"
              required
              autoComplete="new-password"
              value={form.password_confirm}
              onChange={(e) =>
                changeField(
                  "password_confirm",
                  e.target.value
                )
              }
            />
          </label>

          <button disabled={loading}>
            {loading
              ? "Создаём аккаунт..."
              : "Зарегистрироваться"}
          </button>

        </form>

        <p className="auth-bottom">
          Уже есть аккаунт?{" "}
          <Link href="/login">Войти</Link>
        </p>

      </div>

    </main>
  );
}
