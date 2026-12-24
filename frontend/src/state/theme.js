import { useEffect, useState } from "react";

const KEY = "tenantos_theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");

export const storedTheme = () => localStorage.getItem(KEY) || "system";

export function applyTheme(choice = storedTheme()) {
  const dark = choice === "dark" || (choice === "system" && media.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

// choice: "light" | "dark" | "system"
export function useTheme() {
  const [choice, setChoice] = useState(storedTheme);

  useEffect(() => {
    localStorage.setItem(KEY, choice);
    applyTheme(choice);
    if (choice !== "system") return undefined;
    const follow = () => applyTheme("system");
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, [choice]);

  const resolved = choice === "system" ? (media.matches ? "dark" : "light") : choice;
  return { choice, setChoice, resolved };
}
