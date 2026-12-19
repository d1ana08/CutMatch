
"use client";

import { Suspense } from "react";

import type { ReactNode } from "react";

import { useParams } from "next/navigation";

import ReviewSection from "@/components/reviews/ReviewSection";

import PublicGallery from "@/components/media/PublicGallery";


function OrganizationContent({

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

            type="organization"

            id={id}

          />

          <ReviewSection

            type="organization"

            id={id}

          />

        </div>

      )}

    </>

  );

}


export default function OrganizationLayout({

  children,

}: {

  children: ReactNode;

}) {

  return (

    <Suspense fallback={<p>Загрузка...</p>}>

      <OrganizationContent>

        {children}

      </OrganizationContent>

    </Suspense>

  );

}
