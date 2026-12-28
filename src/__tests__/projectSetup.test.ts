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

it('the lock file is whole for every system (npm 11.6 drops parts of it)', () => {
  const { packages } = JSON.parse(read('package-lock.json')) as {
    packages: Record<string, { dependencies?: Record<string, string> }>;
  };
  // Where Node would look for it: beside the package, then further up.
  const found = (from: string, name: string): boolean =>
    `${from}/node_modules/${name}`.replace(/^\//, '') in packages ||
    (from !== '' &&
      found(
        from.slice(0, Math.max(0, from.lastIndexOf('/node_modules/'))),
        name,
      ));
  const missing = Object.entries(packages).flatMap(([at, { dependencies }]) =>
    Object.keys(dependencies ?? {})
      .filter((name) => !found(at, name))
      .map((name) => `${name} for ${at}`),
  );
  // Then: npx npm@11.21.3 install --package-lock-only --ignore-scripts
  expect(missing).toEqual([]);
});

it('both manifests have the same version, never below the 4.6.0 once published', () => {
  expect(appManifest.version).toBe(manifest.version);
  expect(Number(manifest.version.split('.')[0])).toBeGreaterThanOrEqual(5);
});
