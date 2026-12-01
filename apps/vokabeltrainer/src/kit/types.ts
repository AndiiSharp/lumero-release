import type React from 'react';

/** Field types the generic form, list and detail screens understand. */
export type FieldType =
  | 'text'
  | 'multiline'
  | 'number'
  | 'boolean'
  | 'date' // stored as 'YYYY-MM-DD'
  | 'select' // one of options
  | 'tags' // string[]
  | 'color'; // hex string, picked from palette

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  placeholder?: string;
  defaultValue?: unknown;
  /** Show this field's value as a chip in the list row. */
  showInList?: boolean;
}

/** Every stored record. Domain fields live directly on the object. */
export interface Item {
  id: string;
  createdAt: number;
  updatedAt: number;
  [key: string]: any;
}

export interface ItemExtraProps {
  item: Item;
  update: (patch: Partial<Item>) => void;
}

export interface EntityDef {
  /** Storage key and route id, e.g. 'notes'. */
  key: string;
  /** Plural title for the tab, e.g. 'Notizen'. */
  title: string;
  /** Singular for buttons, e.g. 'Notiz'. */
  singular: string;
  /** Emoji used as tab icon. */
  icon: string;
  fields: FieldDef[];
  /** Field shown as row title. */
  titleField: string;
  subtitleField?: string;
  /** Default sort: field key, prefix '-' for descending. Default '-updatedAt'. */
  sortBy?: string;
  /** Optional app-specific block on the detail screen (e.g. habit calendar). */
  DetailExtra?: React.ComponentType<ItemExtraProps>;
  /** Optional app-specific element on the right of a list row (e.g. check button). */
  ListRowExtra?: React.ComponentType<ItemExtraProps>;
  /** Optional sample records created on first start. */
  seed?: Array<Record<string, unknown>>;
}

export interface CustomTab {
  key: string;
  title: string;
  icon: string;
  component: React.ComponentType;
}

export interface AppConfig {
  name: string;
  primaryColor: string;
  /** CRUD entities, each becomes a tab with list/detail/form. */
  entities: EntityDef[];
  /** Custom screens (games, calculators, statistics). Shown before entity tabs if first=true. */
  tabs?: CustomTab[];
  customTabsFirst?: boolean;
  /** Hide the built-in settings tab. */
  hideSettings?: boolean;
}
