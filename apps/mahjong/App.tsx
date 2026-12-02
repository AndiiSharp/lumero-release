import React from 'react';
import { KitApp } from './src/kit';
import config from './src/app.config';

export default function App() {
  return <KitApp config={config} />;
}
