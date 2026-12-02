// Lumvero Packklar design tokens (own palette in the Lumvero indigo/teal family). Contrast of text on surface >= 4.5:1.
import { useColorScheme } from 'react-native';

export interface Theme {
  dark: boolean;
  bg: string; surface: string; surface2: string; border: string;
  text: string; muted: string;
  accent: string; onAccent: string; accentSoft: string; focus: string;
  success: string; successSoft: string; warning: string; warningSoft: string; danger: string;
}

const light: Theme = {
  dark: false,
  bg: '#F5F6FA', surface: '#FFFFFF', surface2: '#EEF0F7', border: '#CDD1E0',
  text: '#141826', muted: '#4A5068',
  accent: '#3F4FE0', onAccent: '#FFFFFF', accentSoft: '#E7E9FD', focus: '#127F86',
  success: '#1F7A4D', successSoft: '#E3F4EA', warning: '#8A5300', warningSoft: '#FCF1DD', danger: '#B42318',
};
const dark: Theme = {
  dark: true,
  bg: '#0E1220', surface: '#171C2E', surface2: '#20263B', border: '#38406A',
  text: '#F2F4FA', muted: '#B4BACF',
  accent: '#8C98FF', onAccent: '#0E1220', accentSoft: '#262E57', focus: '#4FD1D6',
  success: '#5CD69A', successSoft: '#173A2A', warning: '#F2B95C', warningSoft: '#3A2C12', danger: '#FF8A80',
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };
export const radius = { s: 10, m: 14, l: 20 };
export const MIN_TOUCH = 48;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}
