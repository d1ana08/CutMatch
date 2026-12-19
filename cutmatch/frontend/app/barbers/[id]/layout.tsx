
"use client";

import { Suspense } from "react";

import type { ReactNode } from "react";

import { useParams } from "next/navigation";

import ReviewSection from "@/components/reviews/ReviewSection";

import PublicGallery from "@/components/media/PublicGallery";


function BarberContent({

  children,

}: {

  children: ReactNode;

}) {

  const params = useParams<{ id: string }>();

  const id = Number(params.id);

  return (

    <>

      {children}

      {Number.isSafeInteger(id) && id > 0 && (

        <div className="container">

          <PublicGallery

            type="barber"

            id={id}

          />

          <ReviewSection

            type="barber"

            id={id}

          />

        </div>

      )}

    </>

  );

}


export default function BarberLayout({

  children,

}: {

  children: ReactNode;

}) {

  return (

    <Suspense fallback={<p>Загрузка...</p>}>

      <BarberContent>

        {children}

      </BarberContent>

    </Suspense>

  );

}
