
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { api } from "@/lib/api";
import styles from "./team.module.css";


type Organization = {
  id: number;
  name: string;
  status: string;
};

type Member = {
  id: number;
  organization: number;
  organization_name: string;
  user_id: number;
  username: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  is_active: boolean;
  barber_id: number | null;
  barber_active: boolean;
};

type Page<T> = {
  results: T[];
  next: string | null;
};

type Filter = "all" | "active" | "inactive";


const roleNames: Record<string, string> = {

  owner: "Владелец",

  barber: "Мастер",

  admin: "Администратор",

};


async function getAll<T>(
  path: string
): Promise<T[]> {

  const items: T[] = [];

  const separator = path.includes("?")
    ? "&"
    : "?";

  let page = 1;

  while (true) {

    const data = await api<Page<T>>(

      `${path}${separator}page=${page}`

    );

    items.push(...data.results);

    if (!data.next) {

      return items;

    }

    page++;

  }

}


export default function TeamPage() {

  const [organizations, setOrganizations] =
    useState<Organization[]>([]);

  const [members, setMembers] =
    useState<Member[]>([]);

  const [organizationId, setOrganizationId] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [filter, setFilter] =
    useState<Filter>("all");

  const [role, setRole] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [busyId, setBusyId] =
    useState<number | null>(null);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");


  async function loadTeam() {

    setLoading(true);

    setError("");

    try {

      const [organizationData, memberData] =
        await Promise.all([

          getAll<Organization>(
            "/my-organizations/"
          ),

          getAll<Member>(
            "/dashboard/team/"
          ),

        ]);

      setOrganizations(

        organizationData.filter(

          (item) => item.status !== "blocked"

        )

      );

      setMembers(memberData);

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось загрузить команду."

      );

    } finally {

      setLoading(false);

    }

  }


  useEffect(() => {

    loadTeam();

  }, []);


  async function changeMemberStatus(
    member: Member
  ) {

    const action = member.is_active

      ? "deactivate"

      : "activate";

    const confirmation = member.is_active

      ? `Отключить доступ сотрудника ${member.full_name}?`

      : `Восстановить доступ сотрудника ${member.full_name}?`;

    if (!window.confirm(confirmation)) {

      return;

    }

    setBusyId(member.id);

    setError("");

    setMessage("");

    try {

      const updated = await api<Member>(

        `/dashboard/team/${member.id}/${action}/`,

        {

          method: "POST",

          body: JSON.stringify({}),

        }

      );

      setMembers((previous) =>

        previous.map((item) =>

          item.id === updated.id

            ? updated

            : item

        )

      );

      setMessage(

        action === "deactivate"

          ? "Доступ сотрудника отключён."

          : "Доступ сотрудника восстановлен."

      );

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось изменить статус."

      );

    } finally {

      setBusyId(null);

    }

  }


  const organizationMembers = members.filter(

    (member) =>

      !organizationId ||

      member.organization === Number(organizationId)

  );


  const activeMembers = organizationMembers.filter(

    (member) =>

      member.is_active &&

      member.role !== "owner"

  );


  const inactiveMembers = organizationMembers.filter(

    (member) =>

      !member.is_active &&

      member.role !== "owner"

  );


  const barbers = organizationMembers.filter(

    (member) => member.role === "barber"

  );


  const visibleMembers = organizationMembers.filter(

    (member) => {

      if (filter === "active" && !member.is_active) {

        return false;

      }

      if (filter === "inactive" && member.is_active) {

        return false;

      }

      if (role && member.role !== role) {

        return false;

      }

      const query = search.trim().toLowerCase();

      if (!query) {

        return true;

      }

      return [

        member.full_name,

        member.username,

        member.email,

        member.phone,

        member.organization_name,

      ].some(

        (value) =>

          (value || "").toLowerCase().includes(query)

      );

    }

  );


  return (

    <main className="container section">

      <div className={styles.heading}>

        <div>

          <span className="eyebrow">

            УПРАВЛЕНИЕ БИЗНЕСОМ

          </span>

          <h2>Моя команда</h2>

          <p className="muted">

            Управляйте сотрудниками

            и их доступом к организации.

          </p>

        </div>


        <Link

          href="/invitations"

          className="primary-link"

        >

          + Пригласить сотрудника

        </Link>

      </div>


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


      {loading ? (

        <p>Загрузка команды...</p>

      ) : (

        <>

          <section className={styles.stats}>

            <article>

              <span>Всего участников</span>

              <strong>

                {organizationMembers.length}

              </strong>

            </article>


            <article>

              <span>Активные сотрудники</span>

              <strong className={styles.green}>

                {activeMembers.length}

              </strong>

            </article>


            <article>

              <span>Отключённые сотрудники</span>

              <strong>

                {inactiveMembers.length}

              </strong>

            </article>


            <article>

              <span>Мастера</span>

              <strong>

                {barbers.length}

              </strong>

            </article>

          </section>


          <section className={styles.panel}>

            <h3>Фильтры команды</h3>

            <div className={styles.filters}>

              <label>

                Организация

                <select

                  value={organizationId}

                  onChange={(event) =>

                    setOrganizationId(event.target.value)

                  }

                >

                  <option value="">

                    Все организации

                  </option>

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

                Поиск сотрудника

                <input

                  value={search}

                  placeholder="Имя, email или телефон"

                  onChange={(event) =>

                    setSearch(event.target.value)

                  }

                />

              </label>


              <label>

                Роль

                <select

                  value={role}

                  onChange={(event) =>

                    setRole(event.target.value)

                  }

                >

                  <option value="">

                    Все роли

                  </option>

                  <option value="owner">

                    Владельцы

                  </option>

                  <option value="barber">

                    Мастера

                  </option>

                </select>

              </label>

            </div>


            <div className={styles.tabs}>

              {([

                ["all", "Все участники"],

                ["active", "Активные"],

                ["inactive", "Отключённые"],

              ] as [Filter, string][]).map(

                ([key, title]) => (

                  <button

                    key={key}

                    type="button"

                    aria-pressed={filter === key}

                    className={

                      filter === key

                        ? styles.activeTab

                        : styles.secondary

                    }

                    onClick={() => setFilter(key)}

                  >

                    {title}

                  </button>

                )

              )}

              <button

                type="button"

                className={styles.secondary}

                onClick={() => {

                  setOrganizationId("");

                  setSearch("");

                  setRole("");

                  setFilter("all");

                }}

              >

                Сбросить

              </button>

            </div>

          </section>


          <section className={styles.panel}>

            <div className={styles.listHeading}>

              <h3>Сотрудники организации</h3>

              <span className="muted">

                Найдено: {visibleMembers.length}

              </span>

            </div>


            {visibleMembers.length === 0 && (

              <div className={styles.empty}>

                <h3>Сотрудники не найдены</h3>

                <p>

                  Пригласите новых мастеров

                  или измените фильтры.

                </p>

                <Link

                  href="/invitations"

                  className="primary-link"

                >

                  Пригласить сотрудника

                </Link>

              </div>

            )}


            {visibleMembers.map((member) => (

              <article

                key={member.id}

                className={styles.member}

              >

                <div className={styles.avatar}>

                  {member.full_name

                    .charAt(0)

                    .toUpperCase()}

                </div>


                <div className={styles.info}>

                  <span className="eyebrow">

                    УЧАСТНИК #{member.id}

                  </span>

                  <h3>{member.full_name}</h3>

                  <p>@{member.username}</p>

                  <p>{member.organization_name}</p>

                  <p>{member.email}</p>

                  <p>{member.phone || "Телефон не указан"}</p>

                </div>


                <div className={styles.details}>

                  <span className={styles.role}>

                    {roleNames[member.role] || member.role}

                  </span>

                  <span

                    className={

                      member.is_active

                        ? styles.activeStatus

                        : styles.inactiveStatus

                    }

                  >

                    {member.is_active

                      ? "Активен"

                      : "Отключён"}

                  </span>


                  {member.barber_id !== null && (

                    <span className={styles.profileStatus}>

                      Профиль мастера: {

                        member.barber_active

                          ? "Включён"

                          : "Выключен"

                      }

                    </span>

                  )}

                </div>


                <div className={styles.actions}>

                  {member.role === "owner" ? (

                    <span className={styles.protected}>

                      Владелец организации

                    </span>

                  ) : member.role === "barber" ? (

                    <button

                      disabled={busyId !== null}

                      className={

                        member.is_active

                          ? styles.danger

                          : styles.activate

                      }

                      onClick={() =>

                        changeMemberStatus(member)

                      }

                    >

                      {busyId === member.id

                        ? "Сохранение..."

                        : member.is_active

                          ? "Отключить доступ"

                          : "Восстановить доступ"}

                    </button>

                  ) : null}


                  {member.barber_id !== null &&

                    member.is_active &&

                    member.barber_active && (

                      <Link

                        className={styles.outlineLink}

                        href={`/barbers/${member.barber_id}`}

                      >

                        Публичный профиль

                      </Link>

                    )}

                </div>

              </article>

            ))}

          </section>

        </>

      )}

    </main>

  );

}
