// Lumero Journal – Version 1.1.
// 1.0: generische Notizliste mit drei Beispiel-Einträgen, Datum als Rohwert, Speichern nur per Knopf.
// 1.1: Tagebuch mit Datum, Stimmung, Aufgaben zum Abhaken, automatischem Speichern, Suche, Kalender-Rückblick
// und „An diesem Tag“. Einträge aus 1.0 (title/content/createdAt) werden unverändert übernommen.
import type { AppConfig } from './kit';
import { JournalScreen } from './screens/JournalScreen';
import { ReviewScreen } from './screens/ReviewScreen';

const config: AppConfig = {
  name: 'Lumero Journal',
  primaryColor: '#6D4C9F',
  entities: [],
  tabs: [
    { key: 'journal', title: 'Journal', icon: '📔', component: JournalScreen },
    { key: 'review', title: 'Rückblick', icon: '🗓️', component: ReviewScreen },
  ],
  customTabsFirst: true,
};

export default config;
