"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import styles from "./ThemeSwitcher.module.css";

type Theme = "graphite" | "red" | "gold";

const STORAGE_KEY = "cutmatch-theme";

const themes = [
  {
    id: "graphite",
    name: "Графит / бирюза",
    colors: ["#252629", "#28ddd2"],
  },
  {
    id: "red",
    name: "Чёрный / красный",
    colors: ["#101010", "#e4363a", "#ffffff"],
  },
  {
    id: "gold",
    name: "Клуб / золото",
    colors: ["#543620", "#eddbc1", "#d9ae65"],
  },
] as const;

function isTheme(value: unknown): value is Theme {
  return (
    value === "graphite" ||
    value === "red" ||
    value === "gold"
  );
}

function getTheme(): Theme {
  if (typeof window === "undefined") {
    return "graphite";
  }

  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (isTheme(saved)) {
      return saved;
    }
  } catch {
    // Продолжаем работу без localStorage.
  }

  const current = document.documentElement.dataset.theme;

  return isTheme(current) ? current : "graphite";
}

function subscribe(callback: () => void) {
  window.addEventListener("cutmatch-theme", callback);
  window.addEventListener("storage", callback);

  return () => {
    window.removeEventListener("cutmatch-theme", callback);
    window.removeEventListener("storage", callback);
  };
}

function getServerTheme(): Theme {
  return "graphite";
}

export default function ThemeSwitcher() {
  const menuRef = useRef<HTMLDetailsElement>(null);

  const theme = useSyncExternalStore(
    subscribe,
    getTheme,
    getServerTheme
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      const menu = menuRef.current;

      if (
        menu &&
        event.target instanceof Node &&
        !menu.contains(event.target)
      ) {
        menu.open = false;
      }
    }

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && menuRef.current) {
        menuRef.current.open = false;
      }
    }

    document.addEventListener("click", handleClick);
    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("click", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  function selectTheme(value: Theme) {
    document.documentElement.dataset.theme = value;

    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Смена темы работает и без сохранения.
    }

    window.dispatchEvent(new Event("cutmatch-theme"));

    if (menuRef.current) {
      menuRef.current.open = false;
    }
  }

  return (
    <details ref={menuRef} className={styles.switcher}>
      <summary className={styles.trigger}>
        <span className={styles.preview}>
          <i />
          <i />
        </span>

        <span>Тема</span>

        <span className={styles.arrow}>⌄</span>
      </summary>

      <div className={styles.dropdown}>
        <p className={styles.title}>Цветовая тема</p>

        {themes.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={theme === item.id}
            className={`${styles.option} ${
              theme === item.id ? styles.active : ""
            }`}
            onClick={() => selectTheme(item.id)}
          >
            <span className={styles.colors}>
              {item.colors.map((color) => (
                <i
                  key={color}
                  style={{ backgroundColor: color }}
                />
              ))}
            </span>

            <span>{item.name}</span>

            {theme === item.id && (
              <span className={styles.check}>✓</span>
            )}
          </button>
        ))}
      </div>
    </details>
  );
}