// Lumero Rezepte – Version 1.1.
// 1.0: generische Liste mit einem Beispielrezept, Planer/Nährwerte ohne echte Funktion.
// 1.1: Rezepte mit Portionsrechner, Kochmodus Schritt für Schritt, Einkaufsliste, Suche auch nach Zutaten.
// Rezepte aus 1.0 bleiben erhalten (Komma-Zutatenzeilen werden automatisch in einzelne Zutaten getrennt).
import type { AppConfig } from './kit';
import { RecipesScreen } from './screens/RecipesScreen';
import { ShoppingScreen } from './screens/ShoppingScreen';

const config: AppConfig = {
  name: 'Lumero Rezepte',
  primaryColor: '#C2410C',
  entities: [],
  tabs: [
    { key: 'recipes', title: 'Rezepte', icon: '🍲', component: RecipesScreen },
    { key: 'shopping', title: 'Einkauf', icon: '🛒', component: ShoppingScreen },
  ],
  customTabsFirst: true,
};

export default config;
