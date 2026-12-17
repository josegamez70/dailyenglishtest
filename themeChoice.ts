export type ThemeChoice = 'editorial' | 'light' | 'dark' | 'system' | 'retro95';

/**
 * Version 3 opens on Editorial. A visitor with no explicit theme-control
 * choice gets Editorial. The explicit key is written only by that control.
 */
export const THEME_PREF_VERSION = 3;
export const THEME_STORAGE_KEY = 'theme';
export const THEME_VERSION_KEY = 'theme-pref-version';
export const THEME_EXPLICIT_KEY = 'theme-explicit';

export function isThemeChoice(value: string | null | undefined): value is ThemeChoice {
  return value === 'editorial' || value === 'light' || value === 'dark' || value === 'system' || value === 'retro95';
}

/**
 * Editorial, unless the theme control saved a choice.
 * Older stored values (including version 2 light and the previous dark
 * default) are not a choice. The OS color scheme is not a choice.
 */
export function resolveThemeBoot(input: {
  version: number;
  stored: string | null;
  explicit?: string | null;
}): ThemeChoice {
  if (isThemeChoice(input.explicit)) return input.explicit;
  return 'editorial';
}

/** Read the skin. A visitor with no explicit choice is stored as editorial. */
export function readThemeBoot(): ThemeChoice {
  try {
    const version = Number(localStorage.getItem(THEME_VERSION_KEY) || '0');
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    const explicit = localStorage.getItem(THEME_EXPLICIT_KEY);
    const choice = resolveThemeBoot({ version, stored, explicit });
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
    const value = localStorage.getItem(THEME_EXPLICIT_KEY);
    return isThemeChoice(value) ? value : null;
  } catch {
    return null;
  }
}

/** Retro 95 and Editorial are their own looks. System is the only choice that follows the device. */
export function isDarkTheme(choice: ThemeChoice, systemDark: boolean): boolean {
  return choice === 'dark' || (choice === 'system' && systemDark);
}
