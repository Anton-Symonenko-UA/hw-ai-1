export type Theme = "light" | "dark";

export const DEFAULT_THEME: Theme = "light";

/** localStorage key for the user's chosen theme. */
export const THEME_STORAGE_KEY = "theme";

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/**
 * Inline script for <head>. It runs while the HTML is parsed, before the
 * first paint, so a saved theme is applied without a flash of the default.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
