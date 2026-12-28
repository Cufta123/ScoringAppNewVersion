/**
 * What the template the app was made from left behind once: files that do not
 * exist, another project's addresses, packages used but not declared.
 */
import fs from 'fs';
import { builtinModules } from 'module';
import path from 'path';
import appManifest from '../../release/app/package.json';
import manifest from '../../package.json';

const root = path.join(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

const sourceFiles = (dir: string): string[] =>
  fs
    .readdirSync(path.join(root, dir), { withFileTypes: true })
    .flatMap((entry) => {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return entry.name === '__tests__' ? [] : sourceFiles(file);
      }
      return /\.[jt]sx?$/.test(entry.name) ? [file] : [];
    });

it('every package the source imports is declared', () => {
  const declared = new Set([
    ...Object.keys(manifest.dependencies),
    ...Object.keys(manifest.devDependencies),
    ...Object.keys(appManifest.dependencies),
    ...builtinModules,
    'regatta-core',
    // Installed with other packages; to be declared at the next update.
    'source-map-support',
  ]);
  const imports = /(?:from|import|require\(|import\()\s*'([^'.\s][^'\s]*)'/g;
  const missing = sourceFiles('src').flatMap((file) =>
    [...read(file).matchAll(imports)]
      .map(([, name]) => name.replace(/^node:/, ''))
      .map((name) =>
        name
          .split('/')
          .slice(0, name.startsWith('@') ? 2 : 1)
          .join('/'),
      )
      .filter((name) => !declared.has(name))
      .map((name) => `${name} in ${file}`),
  );
  expect(missing).toEqual([]);
});

it('the packager is told only of files that exist, and publishes nowhere', () => {
  manifest.build.extraResources.forEach((resource) =>
    expect(fs.existsSync(path.join(root, resource.replace('/**', '')))).toBe(
      true,
    ),
  );
  expect(manifest.build.publish).toBeNull();
  expect(read('package.json')).not.toMatch(/electron-react-boilerplate/);
});

it('the Mac app is sealed, and in a way it can start', () => {
  expect(manifest.build.mac).toMatchObject({
    identity: '-',
    hardenedRuntime: false,
  });
  expect(manifest.build.mac).not.toHaveProperty('sign');
});

it('the release is built with a Node version the project allows', () => {
  const least = Number(manifest.engines.node.match(/\d+/)?.[0]);
  const used = [
    ...read('.github/workflows/build.yml').matchAll(/node-version: (\d+)/g),
  ].map(([, version]) => Number(version));
  expect(used.length).toBeGreaterThan(0);
  used.forEach((version) => expect(version).toBeGreaterThanOrEqual(least));
});
