import { createContext, useContext } from 'react';

export interface Theme {
  dark: boolean;
  primary: string;
  bg: string;
  card: string;
  text: string;
  muted: string;
  border: string;
  danger: string;
  success: string;
  onPrimary: string;
  space: (n: number) => number;
  radius: number;
  font: { small: number; body: number; title: number; big: number };
}

export const PALETTE = ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#00897B', '#1E88E5', '#5E35B1', '#D81B60', '#6D4C41', '#546E7A'];

export function makeTheme(primary: string, dark: boolean): Theme {
  return {
    dark,
    primary,
    bg: dark ? '#121212' : '#F5F6F8',
    card: dark ? '#1E1E1E' : '#FFFFFF',
    text: dark ? '#F1F1F1' : '#1B1B1F',
    muted: dark ? '#9A9AA0' : '#6B6B73',
    border: dark ? '#2C2C30' : '#E2E3E8',
    danger: '#E53935',
    success: '#43A047',
    onPrimary: '#FFFFFF',
    space: (n: number) => n * 8,
    radius: 12,
    font: { small: 13, body: 16, title: 20, big: 32 },
  };
}

export const ThemeContext = createContext<Theme>(makeTheme('#1E88E5', false));

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
