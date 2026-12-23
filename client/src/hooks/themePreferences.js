const THEME_STORAGE_KEY = 'shreeva-theme';

export const readThemePreference = (storage = globalThis.localStorage) => {
  const savedTheme = storage?.getItem(THEME_STORAGE_KEY);
  return savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark';
};

export const saveThemePreference = (theme, storage = globalThis.localStorage) => {
  storage?.setItem(THEME_STORAGE_KEY, theme);
};

export const getNextTheme = (theme) => (theme === 'dark' ? 'light' : 'dark');

 