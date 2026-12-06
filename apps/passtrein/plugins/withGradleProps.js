// Erlaubt compileSdk 36 mit dem AGP von React Native 0.74 (Warnung unterdrücken) – nötig für targetSdk 36 (Google-Play-Pflicht für neue Apps seit 31.08.2026).
const { withGradleProperties } = require('@expo/config-plugins');
module.exports = function withGradleProps(config) {
  return withGradleProperties(config, (c) => {
    c.modResults = c.modResults.filter((p) => !(p.type === 'property' && p.key === 'android.suppressUnsupportedCompileSdk'));
    c.modResults.push({ type: 'property', key: 'android.suppressUnsupportedCompileSdk', value: '36' });
    return c;
  });
};