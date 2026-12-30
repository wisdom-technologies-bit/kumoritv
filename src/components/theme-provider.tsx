"use client";

import { useEffect } from "react";

type Theme = "dark" | "light" | "system";

function applyTheme(theme: Theme) {
  const resolved = theme === "system"
    ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
    : theme;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    let active = true;
    let preference: Theme = "system";
    try {
      const saved = window.localStorage.getItem("kumoritv:theme");
      if (saved === "dark" || saved === "light" || saved === "system") preference = saved;
    } catch {
      // Account preference can still be loaded when storage is unavailable.
    }
    applyTheme(preference);
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const syncSystem = () => { if (preference === "system") applyTheme("system"); };
    media.addEventListener("change", syncSystem);
    void fetch("/api/preferences", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) return;
      const data = await response.json();
      if (!active || !["dark", "light", "system"].includes(data.theme)) return;
      preference = data.theme as Theme;
      try { window.localStorage.setItem("kumoritv:theme", preference); } catch {}
      applyTheme(preference);
    }).catch(() => {
      // The locally cached theme remains active when offline.
    });
    return () => { active = false; media.removeEventListener("change", syncSystem); };
  }, []);
  return <>{children}</>;
}
