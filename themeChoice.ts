export type ThemeChoice = 'editorial' | 'dark' | 'system' | 'retro95';

/**
 * Version 4 retires the old Light skin. Editorial is the light theme.
 * Dark is the Editorial palette on a navy canvas. The explicit key is
 * written only by the theme control.
 */
export const THEME_PREF_VERSION = 4;
export const THEME_STORAGE_KEY = 'theme';
export const THEME_VERSION_KEY = 'theme-pref-version';
export const THEME_EXPLICIT_KEY = 'theme-explicit';

/** Old Light becomes Editorial. Old Dark becomes the Editorial dark skin. */
export function migrateThemeValue(value: string | null | undefined): ThemeChoice | null {
  if (value === 'light') return 'editorial';
  if (value === 'dark' || value === 'editorial' || value === 'system' || value === 'retro95') return value;
  return null;
}

export function isThemeChoice(value: string | null | undefined): value is ThemeChoice {
  return value === 'editorial' || value === 'dark' || value === 'system' || value === 'retro95';
}

/**
 * Editorial, unless the theme control saved a choice.
 * A saved Light choice is Editorial. A saved Dark choice is Editorial dark.
 * Stored values without the explicit key are not a choice.
 */
export function resolveThemeBoot(input: {
  version: number;
  stored: string | null;
  explicit?: string | null;
}): ThemeChoice {
  const explicit = migrateThemeValue(input.explicit);
  if (explicit) return explicit;
  return 'editorial';
}

/** Read the skin. A visitor with no explicit choice is stored as editorial. */
export function readThemeBoot(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    const explicit = localStorage.getItem(THEME_EXPLICIT_KEY);
    const choice = resolveThemeBoot({
      version: Number(localStorage.getItem(THEME_VERSION_KEY) || '0'),
      stored,
      explicit,
    });
    const migratedExplicit = migrateThemeValue(explicit);
    if (explicit && migratedExplicit && explicit !== migratedExplicit) {
      localStorage.setItem(THEME_EXPLICIT_KEY, migratedExplicit);
    }
    localStorage.setItem(THEME_VERSION_KEY, String(THEME_PREF_VERSION));
    localStorage.setItem(THEME_STORAGE_KEY, choice);
    return choice;
  } catch {
    return 'editorial';
  }
}

/** Remember a choice made with the theme control. Defaults do not call this. */
export function rememberThemeChoice(choice: ThemeChoice): void {
  try {
    localStorage.setItem(THEME_EXPLICIT_KEY, choice);
    localStorage.setItem(THEME_STORAGE_KEY, choice);
    localStorage.setItem(THEME_VERSION_KEY, String(THEME_PREF_VERSION));
  } catch {
    /* storage can be blocked */
  }
}

export function readExplicitTheme(): ThemeChoice | null {
  try {
    return migrateThemeValue(localStorage.getItem(THEME_EXPLICIT_KEY));
  } catch {
    return null;
  }
}

/** Editorial dark, or System when the device asks for a dark scheme. Retro 95 is its own look. */
export function isDarkTheme(choice: ThemeChoice, systemDark: boolean): boolean {
  return choice === 'dark' || (choice === 'system' && systemDark);
}

/** Paint the document. Legacy Tailwind `dark` is not used. */
export function applyDocumentTheme(choice: ThemeChoice, systemDark: boolean): void {
  const root = document.documentElement;
  const retro = choice === 'retro95';
  const dark = !retro && isDarkTheme(choice, systemDark);
  root.classList.toggle('editorial', !retro && !dark);
  root.classList.toggle('editorial-dark', dark);
  root.classList.remove('dark');
  root.style.colorScheme = dark ? 'dark' : 'light';
  if (retro) root.setAttribute('data-theme', 'retro95');
  else root.removeAttribute('data-theme');
}
