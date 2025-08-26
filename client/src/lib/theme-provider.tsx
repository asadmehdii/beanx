import { createContext, useContext, useEffect, useState } from 'react';

type Theme = 'dark' | 'light';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'dark',
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('dark');

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as Theme;
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.className = savedTheme;
    } else {
      // Default to dark theme if nothing is saved
      document.documentElement.className = 'dark';
    }
    
    // Force the class to be applied immediately to prevent flicker
    if (document.documentElement.className === 'dark') {
      document.documentElement.style.colorScheme = 'dark';
      document.documentElement.style.backgroundColor = 'rgb(17, 24, 39)';
      document.documentElement.style.color = 'rgb(229, 231, 235)';
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.className = newTheme;
    
    // Apply inline styles immediately for the selected theme
    if (newTheme === 'dark') {
      document.documentElement.style.colorScheme = 'dark';
      document.documentElement.style.backgroundColor = 'rgb(17, 24, 39)';
      document.documentElement.style.color = 'rgb(229, 231, 235)';
    } else {
      document.documentElement.style.colorScheme = 'light';
      document.documentElement.style.backgroundColor = 'white';
      document.documentElement.style.color = 'rgb(0, 0, 0)';
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}