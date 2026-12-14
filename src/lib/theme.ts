/** Colour theme, stored in a cookie so the server renders the right one (no flash). Light is the default. */
export const THEME_COOKIE = 'NEXT_THEME'
export type Theme = 'light' | 'dark'

export function parseTheme(value: string | undefined): Theme {
  return value === 'dark' ? 'dark' : 'light'
}
