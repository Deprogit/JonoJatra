import { readdirSync } from 'node:fs';

export const files = [
  'index.html', 'offline.html', 'manifest.webmanifest', 'sw.js',
  'LICENSE', 'THIRD_PARTY_NOTICES.md', 'PRIVACY.md',
  'docs/MAP_SOURCES.md', 'docs/BUS-LICENSE.txt',
  ...['assets', 'data'].flatMap(dir =>
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile() && !entry.name.startsWith('.') &&
        /\.(css|js|svg|png|woff2|txt|json)$/.test(entry.name))
      .map(entry => entry.parentPath.replaceAll('\\', '/') + '/' + entry.name)
  )
];
