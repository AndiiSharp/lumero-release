import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/appstate';
import Home from './src/screens/Home';
import SpaceForm from './src/screens/SpaceForm';
import SpaceView from './src/screens/SpaceView';
import CandidateForm from './src/screens/CandidateForm';
import CandidateView from './src/screens/CandidateView';
import Share from './src/screens/Share';
import Settings from './src/screens/Settings';

function Router() {
  const { ready, route: r, th, L } = useApp();
  if (!ready)
    return (
      <View style={{ flex: 1, backgroundColor: th.bg, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={L.loading}>
        <ActivityIndicator color={th.primary} />
      </View>
    );
  // key sorgt dafür, dass jedes Formular eigenen Zustand hat
  switch (r.name) {
    case 'spaceForm': return <SpaceForm key={`sf-${r.id ?? 'new'}`} id={r.id} />;
    case 'space': return <SpaceView key={`s-${r.id}`} id={r.id} />;
    case 'candForm': return <CandidateForm key={`cf-${r.spaceId}-${r.id ?? 'new'}`} spaceId={r.spaceId} id={r.id} />;
    case 'cand': return <CandidateView key={`c-${r.id}`} id={r.id} />;
    case 'share': return <Share key={`sh-${r.spaceId}`} spaceId={r.spaceId} />;
    case 'settings': return <Settings />;
    default: return <Home />;
  }
}

function Bar() {
  const { th } = useApp();
  return <StatusBar style={th.dark ? 'light' : 'dark'} />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Bar />
        <Router />
      </AppProvider>
    </SafeAreaProvider>
  );
}
