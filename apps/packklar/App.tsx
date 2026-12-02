import React, { useEffect } from 'react';
import { ActivityIndicator, BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppProvider, useApp } from './src/appstate';
import { useTheme, space } from './src/theme';
import { Notice } from './src/ui';
import Home from './src/screens/Home';
import NewPackage from './src/screens/NewPackage';
import PackageView from './src/screens/PackageView';
import { Examples, Info, PhotoView } from './src/screens/Extra';

function Shell() {
  const t = useTheme();
  const { ready, route, back, stack, error, clearError } = useApp();
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => back());
    return () => sub.remove();
  }, [back]);
  const title = route.name === 'new' ? 'Paket anlegen' : route.name === 'pkg' ? 'Paket' : route.name === 'photo' ? 'Foto' : route.name === 'examples' ? 'Beispiele' : route.name === 'info' ? 'Deine Daten' : '';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      {stack.length > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, borderBottomWidth: 1, borderBottomColor: t.border, minHeight: 52 }}>
          <Pressable testID="nav-back" accessibilityRole="button" accessibilityLabel="Zurück" onPress={back} hitSlop={8}
            style={{ minHeight: 48, minWidth: 48, justifyContent: 'center', paddingHorizontal: space.s }}>
            <Text style={{ color: t.accent, fontSize: 17, fontWeight: '600' }}>‹ Zurück</Text>
          </Pressable>
          <Text accessibilityRole="header" style={{ color: t.text, fontSize: 17, fontWeight: '700', marginLeft: space.s }}>{title}</Text>
        </View>
      ) : null}
      {error ? <View style={{ paddingHorizontal: space.l, paddingTop: space.m }}><Notice kind="error" title="Das hat nicht geklappt." onClose={clearError}>{error}</Notice></View> : null}
      {!ready ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={t.accent} accessibilityLabel="Lädt" /></View>
      ) : route.name === 'home' ? <Home />
        : route.name === 'new' ? <NewPackage />
        : route.name === 'pkg' ? <PackageView key={route.id} id={route.id} />
        : route.name === 'photo' ? <PhotoView pkgId={route.pkgId} photoId={route.photoId} />
        : route.name === 'examples' ? <Examples />
        : <Info />}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Shell />
      </AppProvider>
    </SafeAreaProvider>
  );
}
