// Bundles the TypeScript tests with esbuild and runs them with node:test (no extra test framework).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const out = path.join(root, '.test-out');
fs.mkdirSync(out, { recursive: true });
const candidates = [path.join(root, 'node_modules', '@esbuild', 'win32-x64', 'esbuild.exe'), 'C:/g/node_modules/@esbuild/win32-x64/esbuild.exe'];
const esbuild = candidates.find((p) => fs.existsSync(p));
if (!esbuild) { console.error('esbuild not found'); process.exit(1); }
const files = fs.readdirSync(path.join(root, 'tests')).filter((f) => f.endsWith('.test.ts'));
for (const f of files) {
  execFileSync(esbuild, [path.join(root, 'tests', f), '--bundle', '--platform=node', '--format=esm', `--outfile=${path.join(out, f.replace(/\.ts$/, '.mjs'))}`], { stdio: 'inherit' });
}
execFileSync(process.execPath, ['--test', ...files.map((f) => path.join(out, f.replace(/\.ts$/, '.mjs')))], { stdio: 'inherit' });
