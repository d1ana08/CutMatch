
"use client";

import Link from "next/link";

import { usePathname } from "next/navigation";


export default function QuickBookingLink() {

  const pathname = usePathname();

  if (

    pathname !== "/" &&

    pathname !== "/organizations"

  ) {

    return null;

  }

  return (

    <div

      style={{

        background: "var(--surface-secondary)",

        color: "var(--text)",

        padding: "13px 20px",

      }}

    >

      <div

        className="container"

        style={{

          display: "flex",

          alignItems: "center",

          justifyContent: "space-between",

          flexWrap: "wrap",

          gap: 12,

        }}

      >

        <span style={{ fontSize: 13 }}>

          Нужна стрижка сегодня?

          Найдите свободного мастера.

        </span>


        <Link

          href="/quick-booking"

          style={{

            color: "var(--text)",

            background: "var(--active)",

            padding: "9px 16px",

            borderRadius: 8,

            fontSize: 13,

            fontWeight: 600,

          }}

        >

          Быстрая запись →

        </Link>

      </div>

    </div>

  );

}
