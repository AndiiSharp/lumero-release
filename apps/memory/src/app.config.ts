// Lumero Paare – Version 1.1.
// 1.0 ließ sich nicht bauen (TypeScript-Fehler) und hatte kein spielbares Memory, nur Listen mit Beispiel-Spielern.
// 1.1: echtes Memory in drei Stufen, Zähler für Züge und Zeit, Spielstand und Bestwerte werden gespeichert.
import type { AppConfig } from './kit';
import { PairsScreen } from './screens/PairsScreen';
import { PairsStatsScreen } from './screens/PairsStatsScreen';

const config: AppConfig = {
  name: 'Lumero Paare',
  primaryColor: '#0D9488',
  entities: [],
  tabs: [
    { key: 'play', title: 'Spiel', icon: '🃏', component: PairsScreen },
    { key: 'best', title: 'Bestwerte', icon: '🏆', component: PairsStatsScreen },
  ],
  customTabsFirst: true,
};

export default config;
