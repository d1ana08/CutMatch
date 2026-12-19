
import type { ReactNode } from "react";

import ExportReports from
  "@/components/analytics/ExportReports";


export default function AnalyticsLayout({

  children,

}: {

  children: ReactNode;

}) {

  return (

    <>

      {children}

      <div className="container">

        <ExportReports />

      </div>

    </>

  );

}
