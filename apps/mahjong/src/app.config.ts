// Lumero Steine – Version 1.1.
// 1.0 („Mahjong“) hatte Listen und Beispieldaten, aber kein funktionierendes Legespiel.
// 1.1: Steine-Legespiel auf einer Pyramide (56 Steine, eigene Symbole), jede Partie ist lösbar,
// Tipp, Rückgängig, Neu mischen, Spielstand und Bestzeit werden gespeichert.
import type { AppConfig } from './kit';
import { StonesScreen } from './screens/StonesScreen';

const config: AppConfig = {
  name: 'Lumero Steine',
  primaryColor: '#B45309',
  entities: [],
  tabs: [{ key: 'play', title: 'Spiel', icon: '🀄', component: StonesScreen }],
  customTabsFirst: true,
};

export default config;
