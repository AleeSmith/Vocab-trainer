"use client";

// Qaranlıq / işıqlı rejim. Seçim brauzerdə yadda qalır (layout.tsx-dəki skript onu ilk çəkilişdən əvvəl tətbiq edir)
import React, { useSyncExternalStore } from "react";

export const THEME_KEY = "vocab_theme";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const isDark = () => document.documentElement.dataset.theme === "dark";

export default function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const toggle = () => {
    document.documentElement.dataset.theme = dark ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, dark ? "light" : "dark");
    } catch {
      // Yaddaş bağlıdır: seçim yalnız bu səhifədə qalır
    }
    listeners.forEach((listener) => listener());
  };
  return (
    <button type="button" onClick={toggle} aria-pressed={dark} aria-label="Qaranlıq rejim" title="Qaranlıq rejim" className="navbtn">
      {dark ? "☀️" : "🌙"}
    </button>
  );
}
