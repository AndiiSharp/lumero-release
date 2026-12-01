// Lumero Vokabeln – Version 1.1.
// 1.0: Absturz sobald die erste Vokabel da war (Hook nach bedingtem return), Quiz-Eingabe ohne Funktion,
// Wiederholungsdatum als „TT.MM.JJJJ“ gespeichert und nicht mehr lesbar – Vokabeln kamen nie wieder dran.
// 1.1: Karteikarte oder Eintippen, beide Richtungen, tolerante Prüfung, Wiederholung in wachsenden Abständen.
// Vokabeln aus 1.0 bleiben erhalten und sind sofort wieder dran.
import type { AppConfig } from './kit';
import { LearnScreen } from './screens/LearnScreen';
import { WordsScreen } from './screens/WordsScreen';
import { VocabStatsScreen } from './screens/VocabStatsScreen';

const config: AppConfig = {
  name: 'Lumero Vokabeln',
  primaryColor: '#00796B',
  entities: [],
  tabs: [
    { key: 'learn', title: 'Lernen', icon: '🎓', component: LearnScreen },
    { key: 'words', title: 'Vokabeln', icon: '📚', component: WordsScreen },
    { key: 'stats', title: 'Fortschritt', icon: '📊', component: VocabStatsScreen },
  ],
  customTabsFirst: true,
};

export default config;
