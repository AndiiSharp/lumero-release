import React, { useEffect, useMemo } from 'react';
import { Text, useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ConfigContext } from './context';
import { makeTheme, ThemeContext } from './theme';
import { loadJSON, saveJSON, useSetting } from './storage';
import { EntityDetailScreen, EntityFormScreen, EntityListScreen } from './screens';
import { SettingsScreen } from './SettingsScreen';
import type { AppConfig } from './types';
import { uid } from './utils';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function icon(emoji: string) {
  return ({ focused }: { focused: boolean }) => <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>;
}

/** Writes entity seed data once, on first start. */
async function seedOnce(cfg: AppConfig) {
  for (const e of cfg.entities) {
    if (!e.seed?.length) continue;
    const flag = await loadJSON<boolean>('seeded:' + e.key, false);
    if (flag) continue;
    const now = Date.now();
    saveJSON('col:' + e.key, e.seed.map((d, i) => ({ ...d, id: uid(), createdAt: now - i, updatedAt: now - i })));
    saveJSON('seeded:' + e.key, true);
  }
}

function Tabs({ config }: { config: AppConfig }) {
  const custom = (config.tabs ?? []).map((tb) => <Tab.Screen key={tb.key} name={tb.key} component={tb.component} options={{ title: tb.title, tabBarIcon: icon(tb.icon) }} />);
  const entities = config.entities.map((e) => (
    <Tab.Screen key={e.key} name={'list-' + e.key} options={{ title: e.title, tabBarIcon: icon(e.icon) }}>
      {() => <EntityListScreen entityKey={e.key} />}
    </Tab.Screen>
  ));
  return (
    <Tab.Navigator screenOptions={{ tabBarActiveTintColor: config.primaryColor }}>
      {config.customTabsFirst ? [...custom, ...entities] : [...entities, ...custom]}
      {config.hideSettings ? null : <Tab.Screen name="settings" component={SettingsScreen} options={{ title: 'Einstellungen', tabBarIcon: icon('⚙️') }} />}
    </Tab.Navigator>
  );
}

export function KitApp({ config }: { config: AppConfig }) {
  const system = useColorScheme();
  const [mode] = useSetting<'System' | 'Hell' | 'Dunkel'>('themeMode', 'System');
  const dark = mode === 'Dunkel' || (mode === 'System' && system === 'dark');
  const theme = useMemo(() => makeTheme(config.primaryColor, dark), [config.primaryColor, dark]);
  const navTheme = dark
    ? { ...DarkTheme, colors: { ...DarkTheme.colors, primary: theme.primary, background: theme.bg, card: theme.card } }
    : { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: theme.primary, background: theme.bg, card: theme.card } };

  useEffect(() => {
    seedOnce(config);
  }, [config]);

  return (
    <SafeAreaProvider>
      <ConfigContext.Provider value={config}>
        <ThemeContext.Provider value={theme}>
          <NavigationContainer theme={navTheme}>
            <StatusBar style={dark ? 'light' : 'dark'} />
            <Stack.Navigator>
              <Stack.Screen name="Tabs" options={{ headerShown: false }}>
                {() => <Tabs config={config} />}
              </Stack.Screen>
              <Stack.Screen name="Detail" component={EntityDetailScreen} />
              <Stack.Screen name="Form" component={EntityFormScreen} />
            </Stack.Navigator>
          </NavigationContainer>
        </ThemeContext.Provider>
      </ConfigContext.Provider>
    </SafeAreaProvider>
  );
}
