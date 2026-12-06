import type { Verdict } from './domain/fit';

export interface Theme {
  dark: boolean;
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  muted: string;
  border: string;
  primary: string;
  onPrimary: string;
  line: string; // Maßlinien-Farbe
  danger: string;
  verdict: Record<Verdict, { fg: string; bg: string; icon: string }>;
}

export const light: Theme = {
  dark: false,
  bg: '#F4F2EE',
  surface: '#FFFFFF',
  surface2: '#ECE8E1',
  text: '#1B1F1E',
  muted: '#5B615F',
  border: '#CFC9BF',
  primary: '#17544A',
  onPrimary: '#FFFFFF',
  line: '#B86E00',
  danger: '#A52A1E',
  verdict: {
    fits: { fg: '#11603A', bg: '#DDF1E4', icon: '✓' },
    no_margin: { fg: '#7A4A00', bg: '#FBEBC8', icon: '=' },
    too_big: { fg: '#A52A1E', bg: '#FBE0DC', icon: '✕' },
    incomplete: { fg: '#3E4756', bg: '#E3E7EE', icon: '?' },
  },
};

export const dark: Theme = {
  dark: true,
  bg: '#121514',
  surface: '#1C2120',
  surface2: '#262C2A',
  text: '#ECEFED',
  muted: '#A3ABA8',
  border: '#3A4240',
  primary: '#5FC2AE',
  onPrimary: '#0B1F1B',
  line: '#F2B25C',
  danger: '#FF8A7A',
  verdict: {
    fits: { fg: '#8BE0AE', bg: '#173526', icon: '✓' },
    no_margin: { fg: '#F7CB74', bg: '#3A2E12', icon: '=' },
    too_big: { fg: '#FF9C8F', bg: '#43201C', icon: '✕' },
    incomplete: { fg: '#C2CBD8', bg: '#262D38', icon: '?' },
  },
};
