/// Theme definitions for Lens.
/// Pattern adapted from RapidRAW's themes.ts.
/// Theme variables are applied to document.documentElement at runtime.

export interface ThemeProps {
  id: Theme;
  name: string;
  cssVariables: Record<string, string>;
}

export enum Theme {
  Dark = "dark",
  Light = "light",
}

export const THEMES: ThemeProps[] = [
  {
    id: Theme.Dark,
    name: "Dark",
    cssVariables: {
      "--app-bg-primary": "rgb(20, 20, 22)",
      "--app-bg-secondary": "rgb(28, 28, 30)",
      "--app-surface": "rgb(35, 35, 38)",
      "--app-text-primary": "rgb(232, 234, 237)",
      "--app-text-secondary": "rgb(140, 140, 150)",
      "--app-accent": "rgb(99, 130, 235)",
      "--app-hover-color": "rgb(120, 150, 245)",
      "--app-border-color": "rgb(50, 50, 55)",
      "--app-button-text": "rgb(255, 255, 255)",
    },
  },
  {
    id: Theme.Light,
    name: "Light",
    cssVariables: {
      "--app-bg-primary": "rgb(240, 240, 242)",
      "--app-bg-secondary": "rgb(255, 255, 255)",
      "--app-surface": "rgb(245, 245, 247)",
      "--app-text-primary": "rgb(20, 20, 22)",
      "--app-text-secondary": "rgb(100, 100, 110)",
      "--app-accent": "rgb(70, 100, 210)",
      "--app-hover-color": "rgb(90, 120, 230)",
      "--app-border-color": "rgb(220, 220, 225)",
      "--app-button-text": "rgb(255, 255, 255)",
    },
  },
];

export const DEFAULT_THEME_ID = Theme.Dark;

/// Apply a theme's CSS variables to the document root
export function applyTheme(themeId: Theme): void {
  const root = document.documentElement;
  const theme =
    THEMES.find((t) => t.id === themeId) ??
    THEMES.find((t) => t.id === DEFAULT_THEME_ID);
  if (!theme) return;

  Object.entries(theme.cssVariables).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  const fontFamily = "Poppins, system-ui, sans-serif";
  root.style.setProperty("--font-family", fontFamily);
}
