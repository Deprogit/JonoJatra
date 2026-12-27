import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('manifest.webmanifest is valid, uses XAMPP-safe relative paths, and references existing icons', () => {
  const manifestPath = path.join(ROOT, 'manifest.webmanifest');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.name, 'JonoJatra - জনযাত্রা');
  assert.equal(manifest.short_name, 'JonoJatra - জনযাত্রা');
  assert.equal(manifest.lang, 'bn');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.start_url.startsWith('./'), 'start_url should be relative for XAMPP subdirectory hosting');
  assert.ok(manifest.scope.startsWith('./'), 'scope should be relative for XAMPP subdirectory hosting');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);

  for (const icon of manifest.icons) {
    assert.ok(icon.src.startsWith('./'), `Icon src must be relative: ${icon.src}`);
    const resolved = path.join(ROOT, icon.src.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(resolved), `Missing icon file: ${icon.src}`);

    if (icon.type === 'image/png') {
      const buf = fs.readFileSync(resolved);
      assert.deepEqual(buf.subarray(0, 8), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      const [expectedW, expectedH] = icon.sizes.split('x').map(Number);
      assert.equal(width, expectedW, `Width mismatch for ${icon.src}`);
      assert.equal(height, expectedH, `Height mismatch for ${icon.src}`);
    }
  }
});

test('sw.js precache entries all exist in workspace, use relative paths, and bumped cache version', () => {
  const swSource = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const {version} = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json')));
  assert.ok(swSource.includes("CACHE_VERSION = 'jonojatra-v" + version + "'"));

  const match = swSource.match(/PRECACHE_URLS\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(match, 'Could not find PRECACHE_URLS array in sw.js');

  const urls = Array.from(match[1].matchAll(/'([^']+)'/g), (m) => m[1]);
  assert.ok(urls.includes('./offline.html'), 'sw.js must precache ./offline.html');
  assert.ok(urls.includes('./index.html'), 'sw.js must precache ./index.html');
  assert.ok(urls.includes('./data/transport-records.json'), 'sw.js must precache transport-records.json');
  assert.ok(urls.includes('./data/future-rail.js'), 'sw.js must precache future-rail.js');

  for (const url of urls) {
    assert.ok(url.startsWith('./'), `Precache URL must be relative: ${url}`);
    if (url === './') continue;
    const resolved = path.join(ROOT, url.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(resolved), `Precached file does not exist: ${url}`);
  }
});

test('index.html includes Bengali lang, manifest link, iOS Safari tags, separate app/data version fields, and bundled-data disclosure', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /<html\s+lang="bn"/);
  assert.match(html, /rel="manifest"\s+href="\.\/manifest\.webmanifest"/);
  assert.match(html, /apple-mobile-web-app-capable/);
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /Add to Home Screen/);
  assert.match(html, /id="header-app-version"/);
  assert.match(html, /id="header-data-updated"/);
  assert.match(html, /id="bundled-notice-bn"/);
  assert.match(html, /id="tab-schedules"/);
  assert.match(html, /id="schedules-grid"/);
  assert.doesNotMatch(html, /#0b6e4f/i, 'Should use neutral theme color instead of old green-heavy accent');
  assert.doesNotMatch(html, /(href|src)="\/(assets|data|manifest|sw)/, 'Avoid root-absolute asset paths that break under /JonoJatra/');
  assert.doesNotMatch(html, /https:\/\/(cdn|fonts\.googleapis|unpkg|jsdelivr)/i, 'Must remain dependency-free with no external CDN assets');
});
