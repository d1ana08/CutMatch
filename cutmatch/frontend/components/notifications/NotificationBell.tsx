
"use client";

import { useEffect, useState } from "react";

import { usePathname } from "next/navigation";

import Link from "next/link";

import { api } from "@/lib/api";

import styles from "./notifications.module.css";


export default function NotificationBell() {

  const pathname = usePathname();

  const [count, setCount] = useState(0);

  const [authorized, setAuthorized] =
    useState(false);


  useEffect(() => {

    let active = true;

    let loading = false;


    async function refresh() {

      if (loading) return;

      loading = true;

      try {

        const data = await api<{ count: number }>(

          "/notifications/unread-count/"

        );

        if (active) {

          setCount(data.count);

          setAuthorized(true);

        }

      } catch {

        if (active) {

          setAuthorized(false);

          setCount(0);

        }

      } finally {

        loading = false;

      }

    }


    setAuthorized(false);

    refresh();


    const interval = window.setInterval(() => {

      if (document.visibilityState === "visible") {

        refresh();

      }

    }, 30000);


    window.addEventListener(

      "notifications-updated",

      refresh

    );


    window.addEventListener(

      "focus",

      refresh

    );


    return () => {

      active = false;

      window.clearInterval(interval);

      window.removeEventListener(

        "notifications-updated",

        refresh

      );

      window.removeEventListener(

        "focus",

        refresh

      );

    };

  }, [pathname]);


  if (!authorized) {

    return null;

  }


  return (

    <Link

      href="/notifications"

      className={styles.bell}

      aria-label={`Уведомления. Непрочитанных: ${count}`}

      title="Уведомления"

    >

      <svg

        width="25"

        height="25"

        viewBox="0 0 24 24"

        fill="none"

        stroke="currentColor"

        strokeWidth="1.8"

        strokeLinecap="round"

        strokeLinejoin="round"

        aria-hidden="true"

      >

        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />

        <path d="M10 21h4" />

      </svg>


      {count > 0 && (

        <span className={styles.counter}>

          {count > 99 ? "99+" : count}

        </span>

      )}

    </Link>

  );

}
