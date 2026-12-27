import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { files } from './site.mjs';

// A changed bundle must cause the deployed worker to refresh its cache.
const hash = createHash('sha256');
for (const file of files.toSorted()) {
  mkdirSync(dirname('dist/' + file), { recursive: true });
  copyFileSync(file, 'dist/' + file);
  hash.update(file).update(readFileSync(file));
}
const worker = readFileSync('sw.js', 'utf8');
const revision = hash.digest('hex').slice(0, 16);
const marker = /CACHE_VERSION \+ '-local(?:-\d+)?'/;
if (!marker.test(worker)) throw new Error('Missing cache revision marker');
writeFileSync('dist/sw.js', worker.replace(marker, "CACHE_VERSION + '-" + revision + "'"));
console.log('Built', files.length, 'files, cache revision', revision);
