import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";

import FavoritesProvider from "@/components/favorites/FavoritesProvider";
import { LayoutFrame } from "@/components/layout/AppShell";

import "./globals.css";
import "./themes.css";

export const metadata: Metadata = {
  title: "CutMatch — Найди своего мастера",
  description: "Платформа онлайн-бронирования мастеров и барбершопов.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="ru"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body>
        <Suspense fallback={<p>Загрузка...</p>}>
          <FavoritesProvider>
            <LayoutFrame>
              {children}
            </LayoutFrame>
          </FavoritesProvider>
        </Suspense>
      </body>
    </html>
  );
}