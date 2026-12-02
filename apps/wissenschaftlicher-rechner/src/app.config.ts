// Lumero Rechner – Version 1.1.
// 1.0 rechnete per Function() (unsicher) und falsch: „^“ war XOR, 2^3 ergab 1; keine wissenschaftlichen Funktionen.
// 1.1: eigener Formel-Parser (kein eval), Punkt vor Strich, Potenzen, Klammern, sin/cos/tan in Grad oder Bogenmaß,
// ln/log, Wurzel, Fakultät, Prozent, π/e, Ans, Verlauf. Deutsche Kommaschreibweise.
import type { AppConfig } from './kit';
import { RechnerScreen } from './screens/RechnerScreen';
import { VerlaufScreen } from './screens/VerlaufScreen';

const config: AppConfig = {
  name: 'Lumero Rechner',
  primaryColor: '#4338CA',
  entities: [],
  tabs: [
    { key: 'calc', title: 'Rechner', icon: '🧮', component: RechnerScreen },
    { key: 'history', title: 'Verlauf', icon: '🕘', component: VerlaufScreen },
  ],
  customTabsFirst: true,
};

export default config;
