// Idempotente Kompatibilitäts-Patches für compileSdk 36 mit Expo SDK 51 (läuft als npm postinstall).
// Jeder Patch ersetzt genau eine bekannte Zeile; fehlt sie (z. B. neuere Version), passiert nichts.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const patches = [
  {
    file: 'node_modules/expo-modules-core/android/src/main/java/expo/modules/adapters/react/permissions/PermissionsService.kt',
    from: 'return requestedPermissions.contains(permission)',
    to: 'return requestedPermissions?.contains(permission) ?: false',
  },
  {
    // iOS 26 SDK: Calendar.Identifier hat neue Fälle (.bangla, .gujarati, …) -> switch nicht mehr erschöpfend
    file: 'node_modules/expo-localization/ios/LocalizationModule.swift',
    from: '      return "iso8601"\n    }',
    to: '      return "iso8601"\n    default:\n      return "gregory"\n    }',
  },
];
for (const p of patches) {
  const f = path.join(root, p.file);
  if (!fs.existsSync(f)) { console.log('skip (fehlt)', p.file); continue; }
  const s = fs.readFileSync(f, 'utf8');
  if (s.includes(p.to)) { console.log('ok (bereits)', p.file); continue; }
  if (!s.includes(p.from)) { console.log('skip (Zeile nicht gefunden)', p.file); continue; }
  fs.writeFileSync(f, s.replace(p.from, p.to));
  console.log('patched', p.file);
}