// Lumero Gewohnheiten – Version 1.1.
// 1.0 hatte einen Haken ohne Wirkung (es wurde nie gespeichert, an welchem Tag etwas erledigt war),
// Statistik und Verlauf zeigten daher nichts Echtes. 1.1 speichert erledigte Tage pro Gewohnheit (`done`)
// und berechnet Serie, Rekord und Quote daraus. Bestehende Gewohnheiten aus 1.0 bleiben erhalten.
import type { AppConfig } from './kit';
import { TodayScreen } from './screens/TodayScreen';
import { OverviewScreen } from './screens/OverviewScreen';

const config: AppConfig = {
  name: 'Lumero Gewohnheiten',
  primaryColor: '#2E7D32',
  entities: [],
  tabs: [
    { key: 'today', title: 'Heute', icon: '✅', component: TodayScreen },
    { key: 'overview', title: 'Übersicht', icon: '📈', component: OverviewScreen },
  ],
  customTabsFirst: true,
};

export default config;
