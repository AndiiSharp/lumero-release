// targetSdk 36 aktiviert Predictive Back standardmäßig; React Native 0.74 erhält dann kein onBackPressed
// mehr und die Hardware-Zurück-Taste beendet die App (gefunden im E2E-Test A01). Opt-out bis zum RN-Upgrade.
const { withAndroidManifest } = require('@expo/config-plugins');
module.exports = function withLegacyBack(config) {
  return withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application?.[0];
    if (app) app.$['android:enableOnBackInvokedCallback'] = 'false';
    return c;
  });
};