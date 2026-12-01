// Lumero Sudoku – ehrliches Sudoku: jedes Rätsel hat genau eine Lösung.
// Version 1.1: eindeutiger Generator, gespeicherter Spielstand, Notizen, Rückgängig, Hinweise,
// echte Statistik statt Beispieldaten.
import type { AppConfig } from './kit';
import { SudokuScreen } from './screens/SudokuScreen';
import { StatsScreen } from './screens/StatsScreen';

const config: AppConfig = {
  name: 'Lumero Sudoku',
  primaryColor: '#4F46E5',
  entities: [],
  tabs: [
    { key: 'game', title: 'Spiel', icon: '🧩', component: SudokuScreen },
    { key: 'stats', title: 'Statistik', icon: '📊', component: StatsScreen },
  ],
  customTabsFirst: true,
};

export default config;
