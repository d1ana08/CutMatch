
"use client";

import {
  Suspense,
  useEffect,
  useState,
} from "react";

import { useParams } from "next/navigation";
import Link from "next/link";

import { api } from "@/lib/api";
import styles from "../organizations.module.css";


type Organization = {
  id: number;
  name: string;
  type: string;
  description: string;
  city: string;
  district: string;
  address: string;
  phone: string;
  barbers_count: number;
  services_count: number;
};

type Barber = {
  id: number;
  display_name: string;
  specialization: string;
  description: string;
  photo_url: string;
  experience: number;
};

type Service = {
  id: number;
  name: string;
  description: string;
  price: string;
  duration: number;
};

type Page<T> = {
  results: T[];
  next: string | null;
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


function OrganizationDetails() {

  const params = useParams<{ id: string }>();

  const id = params.id;

  const [organization, setOrganization] =
    useState<Organization | null>(null);

  const [barbers, setBarbers] =
    useState<Barber[]>([]);

  const [services, setServices] =
    useState<Service[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");


  useEffect(() => {

    let active = true;

    async function load() {

      setLoading(true);
      setError("");
      setOrganization(null);

      try {

        const [
          organizationData,
          barberData,
          serviceData,
        ] = await Promise.all([

          api<Organization>(
            `/public/organizations/${id}/`
          ),

          getAll<Barber>(
            `/public/organizations/${id}/barbers/`
          ),

          getAll<Service>(
            `/public/organizations/${id}/services/`
          ),

        ]);

        if (!active) return;

        setOrganization(organizationData);
        setBarbers(barberData);
        setServices(serviceData);

      } catch (error) {

        if (active) {

          setError(
            error instanceof Error
              ? error.message
              : "Не удалось загрузить организацию."
          );

        }

      } finally {

        if (active) {

          setLoading(false);

        }

      }

    }

    load();

    return () => {
      active = false;
    };

  }, [id]);


  if (loading) {

    return (
      <main className="container section">
        Загрузка организации...
      </main>
    );

  }


  if (!organization) {

    return (

      <main className="container section">

        <h2>Организация недоступна</h2>

        <p>
          {error || "Организация не найдена."}
        </p>

        <Link
          href="/organizations"
          className="primary-link"
        >
          Вернуться в каталог
        </Link>

      </main>

    );

  }


  return (

    <>

      


      <main className="container section">

        <Link
          href="/organizations"
          className="catalog-link"
        >
          ← Все барбершопы
        </Link>


        <section className={styles.detailHero}>

          <div className={styles.businessLogo}>

            {organization.name
              .slice(0, 2)
              .toUpperCase()}

          </div>


          <div>

            <span className="eyebrow">

              {organization.type === "private"
                ? "ЧАСТНЫЙ МАСТЕР"
                : "БАРБЕРШОП"}

            </span>

            <h1>{organization.name}</h1>

            <p>
              {organization.city},
              {" "}
              {organization.address}
            </p>

            {organization.district && (

              <p>
                Район: {organization.district}
              </p>

            )}

            <div className={styles.actions}>

              <a
                href="#masters"
                className="primary-link"
              >
                Выбрать мастера
              </a>

              {organization.phone && (

                <a
                  href={`tel:${organization.phone.replace(
                    /[^+\d]/g,
                    ""
                  )}`}
                  className={styles.outlineLink}
                >
                  Позвонить
                </a>

              )}

            </div>

          </div>

        </section>


        <section className={styles.panel}>

          <h2>Об организации</h2>

          <p>
            {organization.description
              || "Описание пока отсутствует."}
          </p>

          {organization.phone && (

            <p>
              Телефон: {organization.phone}
            </p>

          )}

        </section>


        <section id="masters" className="section">

          <div className={styles.sectionHeading}>

            <h2>Наши мастера</h2>

            <span className="muted">
              {barbers.length} специалистов
            </span>

          </div>


          {barbers.length === 0 && (

            <div className="empty">
              Мастера пока не добавлены.
            </div>

          )}


          <div className={styles.organizationGrid}>

            {barbers.map((barber) => (

              <article
                key={barber.id}
                className={styles.masterCard}
              >

                <div className={styles.masterAvatar}>

                  {barber.display_name
                    .charAt(0)
                    .toUpperCase()}

                </div>

                <h3>{barber.display_name}</h3>

                <p>{barber.specialization}</p>

                <p>
                  Опыт работы: {barber.experience} лет
                </p>

                <p>{barber.description}</p>

                <Link
                  href={`/barbers/${barber.id}`}
                  className="primary-link"
                >
                  Записаться
                </Link>

              </article>

            ))}

          </div>

        </section>


        <section className={styles.panel}>

          <h2>Услуги и цены</h2>

          {services.length === 0 && (

            <p>
              Услуги пока не добавлены.
            </p>

          )}

          {services.map((service) => (

            <article
              key={service.id}
              className={styles.serviceRow}
            >

              <div>

                <h3>{service.name}</h3>

                <p>{service.description}</p>

                <span>
                  {service.duration} минут
                </span>

              </div>

              <strong>
                {service.price} сом
              </strong>

            </article>

          ))}

          <div className={styles.actions}>

            <a
              href="#masters"
              className="primary-link"
            >
              Выбрать мастера и записаться
            </a>

          </div>

        </section>

      </main>


      

    </>

  );

}


export default function OrganizationPage() {

  return (

    <Suspense
      fallback={<p>Загрузка организации...</p>}
    >

      <OrganizationDetails />

    </Suspense>

  );

}
