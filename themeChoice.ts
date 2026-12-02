export type ThemeChoice = 'light' | 'dark' | 'system' | 'retro95';

/**
 * Version 2 forced Retro 95. Dark is the theme when nobody has used the
 * theme control. The explicit key is written only by that control.
 */
export const THEME_PREF_VERSION = 2;
export const THEME_STORAGE_KEY = 'theme';
export const THEME_VERSION_KEY = 'theme-pref-version';
export const THEME_EXPLICIT_KEY = 'theme-explicit';

export function isThemeChoice(value: string | null | undefined): value is ThemeChoice {
  return value === 'light' || value === 'dark' || value === 'system' || value === 'retro95';
}

/**
 * Dark, unless the theme control saved a choice.
 * Light stored at version 2 or later was written by that control: the automatic
 * Retro 95 reset never stored light. Light from before that reset was the old
 * automatic value, so it is not a choice. System and Retro 95 without the
 * explicit key were previous defaults, and the OS color scheme is not a choice.
 */
export function resolveThemeBoot(input: {
  version: number;
  stored: string | null;
  explicit?: string | null;
}): ThemeChoice {
  if (isThemeChoice(input.explicit)) return input.explicit;
  if (input.version >= THEME_PREF_VERSION && input.stored === 'light') return 'light';
  return 'dark';
}

/** Read the skin. A visitor with no explicit choice is stored as dark. */
export function readThemeBoot(): ThemeChoice {
  try {
    const version = Number(localStorage.getItem(THEME_VERSION_KEY) || '0');
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    const explicit = localStorage.getItem(THEME_EXPLICIT_KEY);
    const choice = resolveThemeBoot({ version, stored, explicit });
    if (choice === 'light' && explicit !== 'light') localStorage.setItem(THEME_EXPLICIT_KEY, 'light');
    localStorage.setItem(THEME_VERSION_KEY, String(THEME_PREF_VERSION));
    localStorage.setItem(THEME_STORAGE_KEY, choice);
    return choice;
  } catch {
    return 'dark';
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

/** Retro 95 is its own look. System is the only choice that follows the device. */
export function isDarkTheme(choice: ThemeChoice, systemDark: boolean): boolean {
  return choice === 'dark' || (choice === 'system' && systemDark);
}
