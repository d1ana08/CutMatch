
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";

import { api } from "@/lib/api";
import styles from "./invitations.module.css";


type Organization = {
  id: number;
  name: string;
  status: string;
};

type Invitation = {
  id: number;
  organization: number;
  organization_name: string;
  recipient_email: string;
  sender_name: string;
  status: string;
  created_at: string;
  responded_at: string | null;
};

type Page<T> = {
  results: T[];
  next: string | null;
};

type InvitationAction =
  | "accept"
  | "reject"
  | "cancel";


const statusNames: Record<string, string> = {
  pending: "Ожидает ответа",
  accepted: "Принято",
  rejected: "Отклонено",
  cancelled: "Отменено",
};


async function getAll<T>(
  path: string
): Promise<T[]> {

  const items: T[] = [];

  let page = 1;

  while (true) {

    const data = await api<Page<T>>(
      `${path}?page=${page}`
    );

    items.push(...data.results);

    if (!data.next) {

      return items;

    }

    page++;

  }

}


export default function InvitationsPage() {

  const [organizations, setOrganizations] =
    useState<Organization[]>([]);

  const [received, setReceived] =
    useState<Invitation[]>([]);

  const [sent, setSent] =
    useState<Invitation[]>([]);

  const [organizationId, setOrganizationId] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [tab, setTab] =
    useState<"received" | "sent">("received");

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");


  async function refresh() {

    const [receivedData, sentData] =
      await Promise.all([

        getAll<Invitation>(
          "/invitations/received/"
        ),

        getAll<Invitation>(
          "/invitations/sent/"
        ),

      ]);

    setReceived(receivedData);
    setSent(sentData);

  }


  useEffect(() => {

    async function initialize() {

      try {

        const data = await getAll<Organization>(
          "/my-organizations/"
        );

        const available = data.filter(
          (organization) =>
            organization.status !== "blocked"
        );

        setOrganizations(available);

        if (available.length > 0) {

          setOrganizationId(
            String(available[0].id)
          );

        }

        await refresh();

      } catch (error) {

        setError(
          error instanceof Error
            ? error.message
            : "Не удалось загрузить приглашения."
        );

      } finally {

        setLoading(false);

      }

    }

    initialize();

  }, []);


  async function sendInvitation(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {

      await api("/invitations/", {

        method: "POST",

        body: JSON.stringify({
          organization: Number(organizationId),
          email: email.trim(),
        }),

      });

      setEmail("");

      setTab("sent");

      await refresh();

      setMessage(
        "Приглашение успешно отправлено."
      );

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Не удалось отправить приглашение."
      );

    } finally {

      setBusy(false);

    }

  }


  async function respond(
    id: number,
    action: InvitationAction
  ) {

    const confirmations = {
      accept: "Принять приглашение в организацию?",
      reject: "Отклонить приглашение?",
      cancel: "Отменить отправленное приглашение?",
    };

    if (!window.confirm(confirmations[action])) {

      return;

    }

    setBusy(true);
    setError("");
    setMessage("");

    try {

      await api(
        `/invitations/${id}/${action}/`,
        {
          method: "POST",
          body: JSON.stringify({}),
        }
      );

      await refresh();

      const messages = {
        accept: "Вы присоединились к организации.",
        reject: "Приглашение отклонено.",
        cancel: "Приглашение отменено.",
      };

      setMessage(messages[action]);

    } catch (error) {

      setError(
        error instanceof Error
          ? error.message
          : "Не удалось обработать приглашение."
      );

    } finally {

      setBusy(false);

    }

  }


  const pendingCount = received.filter(
    (invitation) => invitation.status === "pending"
  ).length;

  const currentInvitations =
    tab === "received" ? received : sent;


  return (

    <>

      <div className="context-actions"><Link href="/dashboard" className="secondary-link">Мой бизнес →</Link></div>


      <main className="container section">

        <span className="eyebrow">
          УПРАВЛЕНИЕ КОМАНДОЙ
        </span>

        <h2>Приглашения</h2>

        <p className="muted">
          Подключайте сотрудников к организации
          и управляйте входящими приглашениями.
        </p>


        {loading && (

          <p>Загрузка приглашений...</p>

        )}


        {error && (

          <div className="auth-error" role="alert">
            {error}
          </div>

        )}


        {message && (

          <div className={styles.message} role="status">
            {message}
          </div>

        )}


        {!loading && (

          <>

            <section className={styles.stats}>

              <article>

                <span>Входящие</span>

                <strong>{received.length}</strong>

              </article>

              <article>

                <span>Ожидают ответа</span>

                <strong>{pendingCount}</strong>

              </article>

              <article>

                <span>Отправленные</span>

                <strong>{sent.length}</strong>

              </article>

            </section>


            {organizations.length > 0 && (

              <section className={styles.panel}>

                <h3>Пригласить мастера</h3>

                <p className="muted">
                  Пользователь должен иметь
                  зарегистрированный аккаунт CutMatch.
                </p>

                <form
                  className={styles.form}
                  onSubmit={sendInvitation}
                >

                  <label>

                    Организация

                    <select
                      required
                      value={organizationId}
                      disabled={busy}
                      onChange={(event) =>
                        setOrganizationId(
                          event.target.value
                        )
                      }
                    >

                      {organizations.map((organization) => (

                        <option
                          key={organization.id}
                          value={organization.id}
                        >

                          {organization.name}

                        </option>

                      ))}

                    </select>

                  </label>


                  <label>

                    Email сотрудника

                    <input
                      type="email"
                      required
                      disabled={busy}
                      value={email}
                      placeholder="barber@example.com"
                      onChange={(event) =>
                        setEmail(event.target.value)
                      }
                    />

                  </label>


                  <button
                    disabled={
                      busy ||
                      !email ||
                      !organizationId
                    }
                  >

                    {busy
                      ? "Отправка..."
                      : "Отправить приглашение"}

                  </button>

                </form>

              </section>

            )}


            <section className={styles.panel}>

              <div className={styles.tabs}>

                <button
                  className={
                    tab === "received"
                      ? styles.activeTab
                      : styles.secondary
                  }
                  disabled={busy}
                  onClick={() => setTab("received")}
                >

                  Входящие ({received.length})

                </button>


                <button
                  className={
                    tab === "sent"
                      ? styles.activeTab
                      : styles.secondary
                  }
                  disabled={busy}
                  onClick={() => setTab("sent")}
                >

                  Отправленные ({sent.length})

                </button>

              </div>


              {currentInvitations.length === 0 && (

                <div className={styles.empty}>

                  <h3>Приглашений пока нет</h3>

                  <p>
                    Новые приглашения будут
                    отображаться здесь.
                  </p>

                </div>

              )}


              {currentInvitations.map((invitation) => (

                <article
                  key={invitation.id}
                  className={styles.invitation}
                >

                  <div className={styles.avatar}>

                    {invitation.organization_name
                      .charAt(0)
                      .toUpperCase()}

                  </div>


                  <div className={styles.info}>

                    <h3>
                      {invitation.organization_name}
                    </h3>

                    <p>Роль: мастер</p>

                    <p>

                      {tab === "received"
                        ? `Отправитель: ${invitation.sender_name}`
                        : `Сотрудник: ${invitation.recipient_email}`}

                    </p>

                    <p>

                      {new Date(
                        invitation.created_at
                      ).toLocaleString("ru-RU", {
                        timeZone: "Asia/Bishkek",
                      })}

                    </p>

                  </div>


                  <div className={styles.actions}>

                    <span
                      className={
                        styles[invitation.status]
                        || styles.pending
                      }
                    >

                      {statusNames[invitation.status]
                        || invitation.status}

                    </span>


                    {invitation.status === "pending" &&
                      tab === "received" && (

                        <>

                          <button
                            disabled={busy}
                            onClick={() =>
                              respond(
                                invitation.id,
                                "accept"
                              )
                            }
                          >
                            Принять
                          </button>

                          <button
                            disabled={busy}
                            className={styles.danger}
                            onClick={() =>
                              respond(
                                invitation.id,
                                "reject"
                              )
                            }
                          >
                            Отклонить
                          </button>

                        </>

                      )}


                    {invitation.status === "pending" &&
                      tab === "sent" && (

                        <button
                          disabled={busy}
                          className={styles.danger}
                          onClick={() =>
                            respond(
                              invitation.id,
                              "cancel"
                            )
                          }
                        >
                          Отменить
                        </button>

                      )}

                  </div>

                </article>

              ))}

            </section>

          </>

        )}

      </main>

    </>

  );

}
