"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import FavoriteButton from "@/components/favorites/FavoriteButton";
import AppShell from "@/components/layout/AppShell";
import styles from "./catalog.module.css";

type CatalogType = "barbers" | "organizations";
type CatalogItem = {
  id: number;
  display_name?: string;
  name?: string;
  specialization?: string;
  organization_name?: string;
  organization_id?: number;
  type?: string;
  description: string;
  city: string;
  district: string;
  address: string;
  experience?: number;
  rating: number | null;
  reviews_count: number;
  services_count: number;
  barbers_count?: number;
  min_price: string | null;
  image_url: string | null;
};
type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };
type Filters = {
  search: string;
  district: string;
  service: string;
  min_price: string;
  max_price: string;
  min_rating: string;
  experience: string;
  type: string;
  ordering: string;
};
const defaults: Filters = { search: "", district: "", service: "", min_price: "", max_price: "", min_rating: "", experience: "", type: "", ordering: "recommended" };
type User = { id: number; username: string; first_name: string };

function CardImage({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  return url && !failed ? (
    // Backend supplies actual uploaded photos, including external media URLs.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={name} loading="lazy" onError={() => setFailed(true)} />
  ) : <div className={styles.placeholder}><strong>{name.slice(0, 2).toUpperCase()}</strong></div>;
}

function CatalogCard({ item, mode }: { item: CatalogItem; mode: CatalogType }) {
  const isBarber = mode === "barbers";
  const name = item.display_name || item.name || "Без названия";
  const rating = item.rating === null ? null : Number(item.rating);
  return (
    <article className={styles.card}>
      <div className={styles.imageContainer}>
        <CardImage key={item.image_url || ""} url={item.image_url} name={name}/>
        <div className={styles.favorite}><FavoriteButton type={isBarber ? "barber" : "organization"} targetId={item.id}/></div>
      </div>
      <div className={styles.cardBody}>
        <div className={styles.cardTitle}>
          <h3>{name}</h3>
          <span className={styles.ratingBadge}><span>★</span> {rating !== null && Number.isFinite(rating) ? rating.toFixed(1) : "Нет оценок"}{item.reviews_count > 0 && <small> ({item.reviews_count})</small>}</span>
        </div>
        {isBarber && item.specialization && <p>{item.specialization}</p>}
        {isBarber && item.organization_id && <Link href={`/organizations/${item.organization_id}`} className={styles.organizationLink}>{item.organization_name}</Link>}
        <p className={styles.location}>{[item.city, item.district, item.address].filter(Boolean).join(", ")}</p>
        {item.description && <p className={styles.description}>{item.description}</p>}
        <div className={styles.tags}>
          <span>{isBarber ? `Опыт: ${item.experience || 0} лет` : `Мастеров: ${item.barbers_count || 0}`}</span>
          <span>Услуг: {item.services_count}</span>
        </div>
        <div className={styles.cardFooter}>
          <strong>{item.min_price !== null ? `от ${Number(item.min_price).toLocaleString("ru-RU")} сом` : "Цена не указана"}</strong>
          <Link href={`/${mode}/${item.id}`} className={styles.cta}>{isBarber ? "Записаться" : "Подробнее"}</Link>
        </div>
      </div>
    </article>
  );
}

export default function SearchCatalog({ mode }: { mode: CatalogType }) {
  const isBarber = mode === "barbers";
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [filters, setFilters] = useState<Filters>({ ...defaults });
  const [appliedFilters, setAppliedFilters] = useState<Filters>({ ...defaults });
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  useEffect(() => {
    let active = true;
    api<User>("/auth/me/").then(data => {
      if (active) setUser(data);
    }).catch(() => {
      if (active) setUser(null);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
      Object.entries(appliedFilters).forEach(([key, value]) => {
        if (!value.trim() || (isBarber && key === "type") || (!isBarber && key === "experience")) return;
        params.set(key, value.trim());
      });
      try {
        const data = await api<Page<CatalogItem>>(`/search/${mode}/?${params.toString()}`, { signal: controller.signal });
        if (!active) return;
        setItems(data.results);
        setCount(data.count);
        setHasNext(Boolean(data.next));
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Не удалось загрузить каталог.");
        setItems([]);
        setCount(0);
        setHasNext(false);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; controller.abort(); };
  }, [mode, isBarber, appliedFilters, page]);

  function updateFilter(key: keyof Filters, value: string) {
    setFilters(prev => ({ ...prev, [key]: value }));
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (filters.min_price && filters.max_price && Number(filters.min_price) > Number(filters.max_price)) {
      setError("Минимальная цена не может превышать максимальную.");
      return;
    }
    setPage(1);
    setAppliedFilters({ ...filters });
    setShowFilters(false);
  }

  function searchFromHeader(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setAppliedFilters(prev => ({ ...prev, search: filters.search }));
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  }

  function resetFilters() {
    setFilters({ ...defaults });
    setAppliedFilters({ ...defaults });
    setPage(1);
    setError("");
  }

  function chooseService(value: string) {
    updateFilter("service", value);
    setAppliedFilters(prev => ({ ...prev, service: value }));
    setPage(1);
  }

  function changeOrdering(value: string) {
    updateFilter("ordering", value);
    setAppliedFilters(prev => ({ ...prev, ordering: value }));
    setPage(1);
  }

  function goToPage(value: number) {
    setPage(value);
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  }

  const activeFilterCount = Object.entries(appliedFilters).filter(([key, value]) => key !== "ordering" && Boolean(value)).length;
  const services = [{ label: "Все", value: "" }, { label: "Стрижка", value: "стрижка" }, { label: "Борода", value: "борода" }, { label: "Камуфляж", value: "камуфляж" }];
  const ordering = [
    ["recommended", "Рекомендуемые"], ["rating", "По рейтингу"],
    ["price_asc", "Сначала дешевле"], ["price_desc", "Сначала дороже"],
    ["reviews", "По количеству отзывов"], ...(isBarber ? [["experience", "По опыту работы"]] : []), ["newest", "Сначала новые"]
  ];

  return (
    <AppShell mode={mode} user={user} search={filters.search} onSearchChange={value => updateFilter("search", value)} onSearch={searchFromHeader}>
      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <h1>{isBarber ? "НАЙДИ" : "ВЫБЕРИ"}<br/><span>{isBarber ? "СВОЙ СТИЛЬ." : "БАРБЕРШОП."}</span></h1>
          <p>{isBarber ? "Выбери мастера и запишись онлайн." : "Найди подходящий барбершоп в своём городе."}</p>
          <a href="#catalog" className={styles.cta}>{isBarber ? "Найти мастера" : "Найти барбершоп"} <span aria-hidden="true">→</span></a>
        </div>
      </section>

      <div id="catalog" className={styles.catalog}>
        <div className={styles.catalogTabs}>
          <Link href="/" className={isBarber ? styles.selectedTab : styles.tab}>Мастера</Link>
          <Link href="/organizations" className={!isBarber ? styles.selectedTab : styles.tab}>Барбершопы</Link>
        </div>
        <div className={styles.serviceTabs}>
          {services.map(service => <button key={service.value} type="button" onClick={() => chooseService(service.value)} aria-pressed={appliedFilters.service === service.value} className={appliedFilters.service === service.value ? styles.selectedTab : styles.tab}>{service.label}</button>)}
          <Link href="/quick-booking" className={styles.quickLink}>Быстрая запись →</Link>
        </div>
        <div className={styles.resultsHeader}>
          <div><h2>{isBarber ? "Мастера" : "Барбершопы"}</h2><p className={styles.muted}>Найдено: {count}</p></div>
          <div className={styles.controls}>
            <button type="button" className={styles.tab} aria-expanded={showFilters} onClick={() => setShowFilters(v => !v)}>Фильтры{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}</button>
            <select aria-label="Сортировка" value={filters.ordering} onChange={e => changeOrdering(e.target.value)}>{ordering.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          </div>
        </div>

        {showFilters && <section className={styles.filtersPanel}>
          <form className={styles.form} onSubmit={applyFilters}>
            <label>Поиск<input value={filters.search} maxLength={150} onChange={e => updateFilter("search", e.target.value)} placeholder="Имя или название"/></label>
            <label>Район<input value={filters.district} onChange={e => updateFilter("district", e.target.value)} placeholder="Название района"/></label>
            <label>Услуга<input value={filters.service} onChange={e => updateFilter("service", e.target.value)} placeholder="Например, стрижка"/></label>
            <label>Цена от, сом<input type="number" min="0" step="1" value={filters.min_price} onChange={e => updateFilter("min_price", e.target.value)} placeholder="От"/></label>
            <label>Цена до, сом<input type="number" min="0" step="1" value={filters.max_price} onChange={e => updateFilter("max_price", e.target.value)} placeholder="До"/></label>
            <label>Рейтинг<select value={filters.min_rating} onChange={e => updateFilter("min_rating", e.target.value)}><option value="">Любой рейтинг</option>{["3","4","4.5","5"].map(n => <option key={n} value={n}>От {n} ★</option>)}</select></label>
            {isBarber ? <label>Опыт работы<select value={filters.experience} onChange={e => updateFilter("experience", e.target.value)}><option value="">Любой опыт</option>{["1","3","5","10"].map(n => <option key={n} value={n}>От {n} лет</option>)}</select></label> : <label>Тип организации<select value={filters.type} onChange={e => updateFilter("type", e.target.value)}><option value="">Все организации</option><option value="barbershop">Барбершопы</option><option value="private">Частные мастера</option></select></label>}
            <div className={styles.filterActions}><button type="submit" className={styles.cta} disabled={loading}>Показать результаты</button><button type="button" className={styles.tab} onClick={resetFilters}>Сбросить</button></div>
          </form>
        </section>}

        {error && <p className={styles.error} role="alert">{error}</p>}
        {loading ? (
          <div className={styles.grid} aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className={styles.skeleton}><div/><span/><span/></div>)}</div>
        ) : items.length === 0 ? (
          <div className={styles.empty}><h3>{error ? "Не удалось загрузить каталог" : "Ничего не найдено"}</h3><p>Попробуйте изменить условия поиска.</p><button className={styles.cta} onClick={resetFilters}>Сбросить фильтры</button></div>
        ) : (
          <div className={styles.grid}>{items.map(item => <CatalogCard key={`${mode}-${item.id}`} item={item} mode={mode}/>)}</div>
        )}

        {!loading && totalPages > 1 && <div className={styles.pagination}>
          <button className={styles.tab} disabled={page <= 1} onClick={() => goToPage(page - 1)}>Назад</button>
          <span>{page} / {totalPages}</span>
          <button className={styles.tab} disabled={!hasNext} onClick={() => goToPage(page + 1)}>Далее</button>
        </div>}
      </div>
    </AppShell>
  );
}
