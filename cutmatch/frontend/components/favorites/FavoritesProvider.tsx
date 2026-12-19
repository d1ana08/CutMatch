
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
} from "react";

import type { ReactNode } from "react";

import { usePathname } from "next/navigation";

import { api } from "@/lib/api";


export type FavoriteType =
  | "barber"
  | "organization";


type FavoriteReference = {
  favorite_id: number;
  target_id: number;
};


type FavoriteIds = {
  barbers: FavoriteReference[];
  organizations: FavoriteReference[];
};


type FavoriteResponse = {
  id: number;
  type: FavoriteType;
  target_id: number;
};


type FavoritesContextType = {

  authorized: boolean;

  ready: boolean;

  favorites: FavoriteIds;

  isFavorite: (
    type: FavoriteType,
    id: number
  ) => boolean;

  toggleFavorite: (
    type: FavoriteType,
    id: number
  ) => Promise<void>;

  reload: () => Promise<void>;

};


function emptyFavorites(): FavoriteIds {

  return {
    barbers: [],
    organizations: [],
  };

}


const FavoritesContext =
  createContext<FavoritesContextType | null>(null);


function getKey(type: FavoriteType) {

  return type === "barber"
    ? "barbers"
    : "organizations";

}


export default function FavoritesProvider({

  children,

}: {

  children: ReactNode;

}) {

  const pathname = usePathname();

  const [favorites, setFavorites] =
    useState<FavoriteIds>(emptyFavorites);

  const [authorized, setAuthorized] =
    useState(false);

  const [ready, setReady] =
    useState(false);

  const pending = useRef(new Set<string>());

  const requestVersion = useRef(0);


  async function reload() {

    const version = ++requestVersion.current;

    try {

      const data = await api<FavoriteIds>(
        "/favorites/ids/"
      );

      if (version !== requestVersion.current) {
        return;
      }

      setFavorites(data);

      setAuthorized(true);

    } catch {

      if (version !== requestVersion.current) {
        return;
      }

      setFavorites(emptyFavorites());

      setAuthorized(false);

    } finally {

      if (version === requestVersion.current) {
        setReady(true);
      }

    }

  }


  useEffect(() => {

    setReady(false);

    reload();

    return () => {

      requestVersion.current++;

    };

  }, [pathname]);


  function isFavorite(
    type: FavoriteType,
    id: number
  ) {

    return favorites[getKey(type)].some(

      (item) => item.target_id === id

    );

  }


  async function toggleFavorite(

    type: FavoriteType,

    id: number

  ) {

    if (!authorized || !ready) {

      throw new Error(
        "Необходимо войти в аккаунт."
      );

    }

    const operationKey = `${type}:${id}`;

    if (pending.current.has(operationKey)) {

      return;

    }

    pending.current.add(operationKey);

    const key = getKey(type);

    const existing = favorites[key].find(

      (item) => item.target_id === id

    );

    try {

      if (existing) {

        await api(

          `/favorites/${existing.favorite_id}/`,

          {
            method: "DELETE",
          }

        );

        setFavorites((previous) => ({

          ...previous,

          [key]: previous[key].filter(

            (item) => item.target_id !== id

          ),

        }));

      } else {

        const data = await api<FavoriteResponse>(

          "/favorites/",

          {

            method: "POST",

            body: JSON.stringify({

              type,

              target_id: id,

            }),

          }

        );

        setFavorites((previous) => ({

          ...previous,

          [key]: [

            ...previous[key].filter(

              (item) => item.target_id !== id

            ),

            {
              favorite_id: data.id,
              target_id: id,
            },

          ],

        }));

      }

      await reload();

    } finally {

      pending.current.delete(operationKey);

    }

  }


  return (

    <FavoritesContext.Provider

      value={{

        authorized,

        ready,

        favorites,

        isFavorite,

        toggleFavorite,

        reload,

      }}

    >

      {children}

    </FavoritesContext.Provider>

  );

}


export function useFavorites() {

  const context = useContext(FavoritesContext);

  if (!context) {

    throw new Error(

      "useFavorites requires FavoritesProvider"

    );

  }

  return context;

}
