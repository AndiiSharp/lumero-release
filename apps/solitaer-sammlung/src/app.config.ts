// Lumero Patience – Version 1.1.
// 1.0 („Solitaire Sammlung“) enthielt kein spielbares Spiel, nur eine Liste mit Spielnamen und Beispieldaten.
// 1.1: klassisches Klondike – antippen zum Ziehen, Rückgängig, 1 oder 3 Karten, automatisches Beenden,
// Spielstand und Statistik werden gespeichert.
import type { AppConfig } from './kit';
import { PatienceScreen } from './screens/PatienceScreen';

const config: AppConfig = {
  name: 'Lumero Patience',
  primaryColor: '#15803D',
  entities: [],
  tabs: [{ key: 'play', title: 'Spiel', icon: '🂡', component: PatienceScreen }],
  customTabsFirst: true,
};

export default config;
