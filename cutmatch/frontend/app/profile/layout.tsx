
import Link from "next/link";

import type { ReactNode } from "react";


export default function ProfileLayout({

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

            MY FAVORITES

          </span>

          <h2>Избранное</h2>

          <p className="muted">

            Все любимые мастера и барбершопы

            в одном месте.

          </p>

          <Link

            href="/favorites"

            className="primary-link"

            style={{

              display: "inline-block",

              marginTop: 20,

            }}

          >

            Открыть избранное

          </Link>

        </div>

      </section>

    </>

  );

}
