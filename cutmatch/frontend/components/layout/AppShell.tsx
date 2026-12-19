"use client";

import { useEffect, useState, type ReactNode, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import NotificationBell from "@/components/notifications/NotificationBell";
import { api } from "@/lib/api";
import ThemeSwitcher from "./ThemeSwitcher";
import styles from "./AppShell.module.css";

type IconName = "home" | "users" | "shop" | "calendar" | "bookmark" | "bell" | "settings" | "search" | "pin" | "menu" | "clock" | "profile" | "scissors";

const paths: Record<IconName, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-6h6v6"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M17 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5"/></>,
  shop: <><path d="M3 9h18l-2-5H5zM4 9v11h16V9M9 20v-7h6v7"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/></>,
  bookmark: <path d="M5 3h14v18l-7-5-7 5z"/>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/><circle cx="12" cy="12" r="8"/></>,
  search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
  pin: <><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="3"/></>,
  menu: <path d="M4 5h16M4 12h16M4 19h16"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
  profile: <><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  scissors: <><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.2 8.2 21 21M8.2 15.8 21 3"/></>,
};

function Icon({ name }: { name: IconName }) {
  return <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

type User = { id: number; username: string; first_name: string };

type Props = {
  children: ReactNode;
  mode?: "barbers" | "organizations";
  user: User | null;
  search?: string;
  onSearchChange?: (value: string) => void;
  onSearch?: (event: FormEvent<HTMLFormElement>) => void;
};

const authRoutes = new Set(["/login", "/register", "/forgot-password", "/reset-password"]);
const ownWorkspaceRoutes = new Set(["/dashboard", "/barber-dashboard", "/platform-admin"]);

const pageTitles: Record<string, string> = {
  "/bookings": "Мои записи", "/favorites": "Избранное",
  "/notifications": "Уведомления", "/profile": "Мой профиль",
  "/settings": "Настройки", "/media": "Фотографии",
  "/invitations": "Приглашения", "/quick-booking": "Быстрая запись",
  "/dashboard": "Мой бизнес", "/dashboard/analytics": "Аналитика",
  "/dashboard/team": "Команда", "/dashboard/manage": "Мастера и услуги",
  "/dashboard/schedule": "Расписание", "/dashboard/calendar": "Календарь записей",
  "/barber-dashboard": "Кабинет мастера", "/platform-admin": "Управление платформой",
};

function pageTitle(path: string) {
  if (path.startsWith("/barbers/")) return "Профиль мастера";
  if (path.startsWith("/organizations/")) return "Барбершоп";
  return pageTitles[path] || "CutMatch";
}

function WorkspaceFrame({children, auth = false, pathname}: {children: ReactNode; auth?: boolean; pathname: string}) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={`${styles.workspace} ${auth ? styles.authWorkspace : ""} ${collapsed ? styles.workspaceCollapsed : ""}`}>
      <header className={styles.workspaceTop}>
        <div className={styles.workspaceLeft}>
          <Link href="/" className={styles.brand} aria-label="CutMatch — главная">
            <span className={styles.logo}><Icon name="scissors" /></span>
            CutMatch
          </Link>
          {!auth && <button type="button" className={styles.workspaceToggle} aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"} aria-expanded={!collapsed} onClick={() => setCollapsed(v => !v)}><Icon name="menu"/></button>}
        </div>
        <div className={styles.actions}>
          {!auth && <span className={styles.workspaceTitle}>{pageTitle(pathname)}</span>}
          <ThemeSwitcher />
          {!auth && <div className={styles.bellSlot}><NotificationBell/></div>}
        </div>
      </header>
      {children}
    </div>
  );
}

function StandardFrame({children, pathname}: {children: ReactNode; pathname: string}) {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    let active = true;
    api<User>("/auth/me/").then(data => { if (active) setUser(data); }).catch(() => { if (active) setUser(null); });
    return () => { active = false; };
  }, [pathname]);
  return <AppShell user={user}>{children}</AppShell>;
}

export function LayoutFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  // Catalog supplies its own shell and controls its search.
  if (pathname === "/" || pathname === "/organizations") return <>{children}</>;
  if (authRoutes.has(pathname)) return <WorkspaceFrame auth pathname={pathname}>{children}</WorkspaceFrame>;
  if (ownWorkspaceRoutes.has(pathname)) return <WorkspaceFrame key={pathname} pathname={pathname}>{children}</WorkspaceFrame>;
  return <StandardFrame pathname={pathname}>{children}</StandardFrame>;
}

const navigation: { label: string; href: string; icon: IconName }[] = [
  { label: "Главная", href: "/", icon: "home" },
  { label: "Мастера", href: "/#catalog", icon: "users" },
  { label: "Барбершопы", href: "/organizations", icon: "shop" },
  { label: "Мои записи", href: "/bookings", icon: "calendar" },
  { label: "Быстрая запись", href: "/quick-booking", icon: "clock" },
  { label: "Избранное", href: "/favorites", icon: "bookmark" },
  { label: "Уведомления", href: "/notifications", icon: "bell" },
  { label: "Профиль", href: "/profile", icon: "profile" },
];

const businessNavigation: typeof navigation = [
  { label: "Обзор бизнеса", href: "/dashboard", icon: "shop" },
  { label: "Аналитика", href: "/dashboard/analytics", icon: "home" },
  { label: "Команда", href: "/dashboard/team", icon: "users" },
  { label: "Мастера и услуги", href: "/dashboard/manage", icon: "scissors" },
  { label: "Расписание", href: "/dashboard/schedule", icon: "clock" },
  { label: "Календарь записей", href: "/dashboard/calendar", icon: "calendar" },
  { label: "Приглашения", href: "/invitations", icon: "bell" },
  { label: "Фотографии", href: "/media", icon: "profile" },
  { label: "Каталог мастеров", href: "/", icon: "home" },
];

export default function AppShell({ children, mode, user, search, onSearchChange, onSearch }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname() || "/";
  const links = pathname.startsWith("/dashboard/") ? businessNavigation : navigation;
  const name = user?.first_name || user?.username || "";
  const profileHref = user ? "/profile" : "/login";

  function isActive(href: string) {
    return href === pathname || (href === "/#catalog" && pathname.startsWith("/barbers/")) || (href === "/organizations" && pathname.startsWith("/organizations/"));
  }

  return (
    <div className={`${styles.shell} ${collapsed ? styles.collapsed : ""}`}>
      <aside className={styles.sidebar}>
        <Link href="/" className={styles.brand} aria-label="CutMatch — главная">
          <span className={styles.logo}><Icon name="scissors" /></span>
          <span className={styles.navText}>CutMatch</span>
        </Link>
        <nav className={styles.nav} aria-label="Основная навигация">
          {links.map(item => (
            <Link key={item.href} href={item.href} title={item.label} aria-label={item.label} aria-current={isActive(item.href) ? "page" : undefined} className={`${styles.navLink} ${isActive(item.href) ? styles.active : ""}`}>
              <Icon name={item.icon}/>
              <span className={styles.navText}>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className={styles.sidebarBottom}>
          <Link className={`${styles.navLink} ${pathname === "/settings" ? styles.active : ""}`} href={user ? "/settings" : "/login"} title="Настройки" aria-label="Настройки">
            <Icon name="settings"/><span className={styles.navText}>Настройки</span>
          </Link>
          <button className={styles.collapseButton} type="button" aria-expanded={!collapsed} aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"} onClick={() => setCollapsed(v => !v)}>
            <Icon name="menu"/><span className={styles.navText}>Свернуть меню</span>
          </button>
        </div>
      </aside>

      <div className={styles.content}>
        <header className={styles.topbar}>
          <div className={styles.city}>{mode ? <><Icon name="pin"/> Бишкек</> : pageTitle(pathname)}</div>
          {onSearch && onSearchChange && <form className={styles.search} onSubmit={onSearch} role="search">
            <Icon name="search"/>
            <input aria-label="Поиск по каталогу" maxLength={150} value={search} onChange={e => onSearchChange(e.target.value)} placeholder="Найти мастера или барбершоп"/>
            <button type="submit" aria-label="Найти">→</button>
          </form>}
          <div className={styles.actions}>
            <ThemeSwitcher/>
            <div className={styles.bellSlot}><NotificationBell/></div>
            {user ? (
              <Link href={profileHref} className={styles.avatar} title={name || "Профиль"} aria-label="Профиль">{name.slice(0, 1).toUpperCase() || "К"}</Link>
            ) : (
              <><Link href="/login" className={styles.login}>Войти</Link><Link href="/register" className={styles.register}>Регистрация</Link></>
            )}
            <details key={pathname} className={styles.mobileMenu}>
              <summary aria-label="Все разделы"><Icon name="menu"/></summary>
              <div className={styles.mobileLinks}>
                {links.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
                <Link href={profileHref}>{user ? "Профиль" : "Войти"}</Link>
                <Link href={user ? "/settings" : "/register"}>{user ? "Настройки" : "Регистрация"}</Link>
              </div>
            </details>
          </div>
        </header>

        <div className={styles.main}>{children}</div>

        <footer className={styles.footer}>CutMatch · Developed by Motion Community © 2026</footer>
      </div>
      <nav className={styles.dock} aria-label="Мобильная навигация">
        {links.filter(item => (pathname.startsWith("/dashboard/") ? ["/dashboard", "/dashboard/team", "/dashboard/calendar", "/dashboard/analytics"] : ["/", "/organizations", "/bookings", "/favorites"]).includes(item.href)).map(item => (
          <Link key={item.href} href={item.href} aria-label={item.label} className={isActive(item.href) ? styles.active : ""}><Icon name={item.icon}/></Link>
        ))}
        <Link href={profileHref} aria-label={user ? "Профиль" : "Войти"}><Icon name="profile"/></Link>
      </nav>
    </div>
  );
}
