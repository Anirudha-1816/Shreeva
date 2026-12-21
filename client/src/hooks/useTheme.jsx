import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {
  getNextTheme,
  readThemePreference,
  saveThemePreference,
} from './themePreferences.js';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readThemePreference);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveThemePreference(theme);
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#191919' : '#ffffff');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((currentTheme) => getNextTheme(currentTheme));
  }, []);

  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
}
