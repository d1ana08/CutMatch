
import Link from "next/link";

import type { ReactNode } from "react";


export default function SettingsLayout({

  children,

}: {

  children: ReactNode;

}) {

  return (

    <>

      {children}

      <section className="container section">

        <div className="profile-card">

          <span className="eyebrow">

            MEDIA CENTER

          </span>

          <h2>Фотографии и портфолио</h2>

          <p className="muted">

            Загружайте аватар, фотографии мастера,

            логотипы организаций и выполненные работы.

          </p>

          <Link

            href="/media"

            className="primary-link"

            style={{

              display: "inline-block",

              marginTop: 20,

            }}

          >

            Управление фотографиями

          </Link>

        </div>

      </section>

    </>

  );

}
