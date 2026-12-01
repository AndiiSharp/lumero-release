import { createContext, useContext } from 'react';
import type { AppConfig } from './types';

export const ConfigContext = createContext<AppConfig>({ name: 'App', primaryColor: '#1E88E5', entities: [] });

export function useConfig(): AppConfig {
  return useContext(ConfigContext);
}
