"use client";

import { useEffect, useLayoutEffect } from "react";
import {
  DEFAULT_THEME,
  THEME_STORAGE_KEY,
  isTheme,
  type Theme,
} from "@/lib/theme";
import styles from "./ThemeToggle.module.css";

function readStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

export default function ThemeToggle() {
  // The inline script from lib/theme.ts applies the saved theme before paint.
  // In development, Strict Mode resets <html> attributes on remount, so apply
  // it again here. In production this is a no-op.
  useLayoutEffect(() => {
    const stored = readStoredTheme();
    if (stored) applyTheme(stored);
  }, []);

  // Keep other open tabs in step: the `storage` event fires in every tab
  // except the one that changed the value.
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      // key is null when the whole storage was cleared.
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
      applyTheme(isTheme(event.newValue) ? event.newValue : DEFAULT_THEME);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function toggle() {
    const next: Theme =
      document.documentElement.getAttribute("data-theme") === "dark"
        ? "light"
        : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage unavailable: the theme still changes for this page view.
    }
  }

  // Both labels are rendered; CSS shows the one that matches the current
  // data-theme, so the label is right on first paint without React state.
  // The hidden text tells screen reader users which theme is on now.
  return (
    <button
      type="button"
      className={styles.toggle}
      onClick={toggle}
      title="Toggle color theme"
    >
      <span className={styles.toDark}>
        <span aria-hidden="true" className={styles.icon}>
          ☾
        </span>
        <span className={styles.label}>Dark mode</span>
        <span className={styles.srOnly}> (current theme: light)</span>
      </span>
      <span className={styles.toLight}>
        <span aria-hidden="true" className={styles.icon}>
          ☀
        </span>
        <span className={styles.label}>Light mode</span>
        <span className={styles.srOnly}> (current theme: dark)</span>
      </span>
    </button>
  );
}
