// Lumero Blöcke – Version 1.1.
// 1.0 stürzte im Spiel ab (TypeError im Raster). 1.1: neues 8×8-Spiel mit drei Teilen, Antippen statt Ziehen
// (auch für VoiceOver bedienbar), Reihen und Spalten werden geleert, Spielstand und Rekord werden gespeichert.
import type { AppConfig } from './kit';
import { BlocksScreen } from './screens/BlocksScreen';

const config: AppConfig = {
  name: 'Lumero Blöcke',
  primaryColor: '#2563EB',
  entities: [],
  tabs: [{ key: 'game', title: 'Spiel', icon: '🧱', component: BlocksScreen }],
  customTabsFirst: true,
};

export default config;
