
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { api } from "@/lib/api";

import ReviewForm from "@/components/reviews/ReviewForm";

import RescheduleForm from "@/components/bookings/RescheduleForm";


type Booking = {
  id: number;
  barber: number;
  service: number;
  barber_name: string;
  service_name: string;
  start: string;
  end: string;
  price: string;
  duration: number;
  status: string;
};

type BookingResponse = {
  count: number;
  next: string | null;
  previous: string | null;
  results: Booking[];
};

type Tab = "all" | "upcoming" | "history";


const statusNames: Record<string, string> = {

  confirmed: "Подтверждено",

  in_progress: "В процессе",

  completed: "Завершено",

  cancelled: "Отменено",

  no_show: "Неявка",

};


const statusColors: Record<string, string> = {

  confirmed: "var(--info)",

  in_progress: "var(--warning)",

  completed: "var(--success)",

  cancelled: "var(--danger)",

  no_show: "var(--danger)",

};


const statusBackgrounds: Record<string, string> = {

  confirmed: "var(--info-bg)",

  in_progress: "var(--warning-bg)",

  completed: "var(--success-bg)",

  cancelled: "var(--danger-bg)",

  no_show: "var(--danger-bg)",

};


function formatDate(value: string) {

  return new Date(value).toLocaleString("ru-RU", {

    timeZone: "Asia/Bishkek",

    day: "2-digit",

    month: "long",

    year: "numeric",

    hour: "2-digit",

    minute: "2-digit",

  });

}


async function getAllBookings(): Promise<Booking[]> {

  const result: Booking[] = [];

  let page = 1;

  while (true) {

    const data = await api<BookingResponse>(

      `/bookings/?page=${page}`

    );

    result.push(...data.results);

    if (!data.next) {

      return result;

    }

    page++;

  }

}


export default function BookingsPage() {

  const [bookings, setBookings] =
    useState<Booking[]>([]);

  const [reviewed, setReviewed] =
    useState<number[]>([]);

  const [reviewBooking, setReviewBooking] =
    useState<number | null>(null);

  const [rescheduleBooking, setRescheduleBooking] =
    useState<number | null>(null);

  const [tab, setTab] =
    useState<Tab>("all");

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [message, setMessage] =
    useState("");


  async function loadBookings() {

    setLoading(true);

    setError("");

    try {

      const [bookingData, reviewData] =
        await Promise.all([

          getAllBookings(),

          api<{ booking_ids: number[] }>(

            "/ratings/my-reviewed/"

          ),

        ]);

      setBookings(bookingData);

      setReviewed(reviewData.booking_ids);

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось загрузить записи."

      );

    } finally {

      setLoading(false);

    }

  }


  useEffect(() => {

    loadBookings();

  }, []);


  async function cancelBooking(id: number) {

    if (!window.confirm(

      "Вы действительно хотите отменить запись?"

    )) {

      return;

    }

    setBusy(true);

    setError("");

    setMessage("");

    try {

      await api(`/bookings/${id}/cancel/`, {

        method: "POST",

      });

      setMessage("Запись успешно отменена.");

      setRescheduleBooking(null);

      await loadBookings();

    } catch (error) {

      setError(

        error instanceof Error

          ? error.message

          : "Не удалось отменить запись."

      );

    } finally {

      setBusy(false);

    }

  }


  function openReschedule(id: number) {

    setReviewBooking(null);

    setRescheduleBooking(id);

    setError("");

    setMessage("");

  }


  function openReview(id: number) {

    setRescheduleBooking(null);

    setReviewBooking(id);

    setMessage("");

    setError("");

  }


  function handleRescheduleSuccess() {

    setRescheduleBooking(null);

    setMessage("Запись успешно перенесена.");

    loadBookings();

  }


  const upcoming = bookings.filter(

    (booking) =>

      booking.status === "confirmed" ||

      booking.status === "in_progress"

  );


  const history = bookings.filter(

    (booking) =>

      ["completed", "cancelled", "no_show"]

        .includes(booking.status)

  );


  const visibleBookings = (

    tab === "upcoming"

      ? upcoming

      : tab === "history"

        ? history

        : bookings

  );


  const sortedBookings = [...visibleBookings].sort(

    (a, b) => {

      if (tab === "upcoming") {

        return (

          new Date(a.start).getTime() -

          new Date(b.start).getTime()

        );

      }

      return (

        new Date(b.start).getTime() -

        new Date(a.start).getTime()

      );

    }

  );


  return (

    <>

      


      <main className="container profile-page">

        <span className="eyebrow">

          ЛИЧНЫЙ КАБИНЕТ

        </span>

        <h2>Мои записи</h2>

        <p className="muted">

          Управляйте посещениями, переносите записи

          и оставляйте отзывы.

        </p>


        <div style={{

          display: "flex",

          flexWrap: "wrap",

          gap: 12,

          margin: "25px 0",

        }}>

          <button

            disabled={busy || loading || rescheduleBooking !== null || reviewBooking !== null}

            aria-pressed={tab === "all"}

            onClick={() => setTab("all")}

            style={{

              opacity: tab === "all" ? 1 : 0.65,

            }}

          >

            Все ({bookings.length})

          </button>


          <button

            disabled={busy || loading || rescheduleBooking !== null || reviewBooking !== null}

            aria-pressed={tab === "upcoming"}

            onClick={() => setTab("upcoming")}

            style={{

              opacity: tab === "upcoming" ? 1 : 0.65,

            }}

          >

            Активные ({upcoming.length})

          </button>


          <button

            disabled={busy || loading || rescheduleBooking !== null || reviewBooking !== null}

            aria-pressed={tab === "history"}

            onClick={() => setTab("history")}

            style={{

              opacity: tab === "history" ? 1 : 0.65,

            }}

          >

            История ({history.length})

          </button>

        </div>


        {loading && (

          <p>Загрузка записей...</p>

        )}


        {error && (

          <div className="auth-error" role="alert">

            <p>{error}</p>

            <Link href="/login">

              Войти в аккаунт

            </Link>

          </div>

        )}


        {message && (

          <div

            role="status"

            style={{

              color: "var(--success)",

              background: "var(--success-bg)",

              padding: 16,

              borderRadius: 10,

              marginTop: 20,

            }}

          >

            {message}

          </div>

        )}


        {!loading &&

          !error &&

          sortedBookings.length === 0 && (

            <section className="empty">

              <h3>Записей пока нет</h3>

              <p>

                Найдите подходящего мастера

                и запишитесь онлайн.

              </p>

              <Link

                href="/"

                className="primary-link"

              >

                Найти мастера

              </Link>

            </section>

          )}


        {!loading && sortedBookings.map((booking) => {

          const canChange =

            booking.status === "confirmed" &&

            new Date(booking.start).getTime() >

              Date.now();


          return (

            <article

              className="profile-card"

              key={booking.id}

            >

              <div style={{

                display: "flex",

                alignItems: "center",

                justifyContent: "space-between",

                flexWrap: "wrap",

                gap: 12,

              }}>

                <span className="eyebrow">

                  ЗАПИСЬ #{booking.id}

                </span>


                <span style={{

                  fontSize: 12,

                  fontWeight: 600,

                  borderRadius: 8,

                  padding: "8px 12px",

                  background:

                    statusBackgrounds[booking.status] ||

                    "var(--neutral-bg)",

                  color:

                    statusColors[booking.status] ||

                    "var(--neutral)",

                }}>

                  {statusNames[booking.status] ||

                    booking.status}

                </span>

              </div>


              <h2 style={{ marginTop: 20 }}>

                {booking.barber_name}

              </h2>


              <p>{booking.service_name}</p>


              <div className="profile-fields">

                <div>

                  <span>Дата и время</span>

                  <strong>

                    {formatDate(booking.start)}

                  </strong>

                </div>


                <div>

                  <span>Длительность</span>

                  <strong>

                    {booking.duration} минут

                  </strong>

                </div>


                <div>

                  <span>Стоимость</span>

                  <strong>

                    {booking.price} сом

                  </strong>

                </div>

              </div>


              {canChange && (

                <>

                  {rescheduleBooking === booking.id ? (

                    <RescheduleForm

                      bookingId={booking.id}

                      barberId={booking.barber}

                      serviceId={booking.service}

                      currentStart={booking.start}

                      onSuccess={handleRescheduleSuccess}

                      onCancel={() =>

                        setRescheduleBooking(null)

                      }

                    />

                  ) : (

                    <div style={{

                      display: "flex",

                      flexWrap: "wrap",

                      gap: 12,

                      marginTop: 20,

                    }}>

                      <button

                        disabled={busy || rescheduleBooking !== null || reviewBooking !== null}

                        onClick={() =>

                          openReschedule(booking.id)

                        }

                      >

                        Перенести запись

                      </button>


                      <button

                        disabled={busy || rescheduleBooking !== null || reviewBooking !== null}

                        style={{

                          background: "var(--danger)",

                        }}

                        onClick={() =>

                          cancelBooking(booking.id)

                        }

                      >

                        Отменить запись

                      </button>

                    </div>

                  )}

                </>

              )}


              {booking.status === "completed" && (

                <>

                  {reviewed.includes(booking.id) ? (

                    <p style={{

                      color: "var(--success)",

                      marginTop: 20,

                      fontWeight: 600,

                    }}>

                      ✓ Вы уже оставили отзыв

                    </p>

                  ) : reviewBooking === booking.id ? (

                    <ReviewForm

                      bookingId={booking.id}

                      onCancel={() =>

                        setReviewBooking(null)

                      }

                      onSuccess={() => {

                        setReviewed((previous) => [

                          ...previous,

                          booking.id,

                        ]);

                        setReviewBooking(null);

                        setMessage(

                          "Спасибо! Ваш отзыв опубликован."

                        );

                      }}

                    />

                  ) : (

                    <button

                      style={{ marginTop: 20 }}

                      disabled={busy || reviewBooking !== null || rescheduleBooking !== null}

                      onClick={() =>

                        openReview(booking.id)

                      }

                    >

                      ★ Оставить отзыв

                    </button>

                  )}

                </>

              )}

            </article>

          );

        })}

      </main>


      

    </>

  );

}
