// Lumero Einheiten – schnelle, nachvollziehbare Umrechnung (offline).
// Version 1.1: echte Umrechnungstabellen statt fünf fest verdrahteter Paare, eine Hauptansicht,
// gemerkte Umrechnungen (kompatibel mit den Einträgen aus 1.0).
import type { AppConfig } from './kit';
import { ConverterScreen } from './screens/ConverterScreen';
import { SavedScreen } from './screens/SavedScreen';

const config: AppConfig = {
  name: 'Lumero Einheiten',
  primaryColor: '#0E7C86',
  entities: [],
  tabs: [
    { key: 'convert', title: 'Umrechnen', icon: '⇄', component: ConverterScreen },
    { key: 'saved', title: 'Gemerkt', icon: '📌', component: SavedScreen },
  ],
  customTabsFirst: true,
};

export default config;
