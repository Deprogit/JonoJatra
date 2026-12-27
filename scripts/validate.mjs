import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import Ajv from 'ajv/dist/2020.js';
import formats from 'ajv-formats';
import { parse } from 'yaml';
import { APP_VERSION } from '../assets/js/data-engine.js';
import { files } from './site.mjs';

const read = file => readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const ajv = formats(new Ajv({ allErrors: true }));
for (const file of files) {
  if (file.endsWith('.json')) json(file);
  if (file.endsWith('.js')) execFileSync(process.execPath, ['--check', file]);
}
const valid = ajv.validate(json('data/schema.json'), json('data/transport-records.json'));
assert.ok(valid, ajv.errorsText(ajv.errors));
assert.equal(json('package.json').version, APP_VERSION);
for (const id of ['header', 'hero', 'footer']) {
  assert.ok(read('index.html').includes(id + '-app-version">' + APP_VERSION + '<'), id);
}
for (const folder of ['.github/ISSUE_TEMPLATE', '.github/workflows']) {
  for (const name of readdirSync(folder).filter(n => n.endsWith('.yml'))) {
    const doc = parse(read(folder + '/' + name));
    assert.ok(doc.name && (doc.jobs || doc.body?.length), name);
  }
}
for (const file of ['README.md', 'README.bn.md', 'CONTRIBUTING.md', 'THIRD_PARTY_NOTICES.md']) {
  for (const [, link] of read(file).matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
    if (/^https?:\/\//.test(link)) continue;
    read(link);
    if (file === 'THIRD_PARTY_NOTICES.md') assert.ok(files.includes(link), link);
  }
}
console.log('Validated JSON, record schema, JS syntax, versions, YAML and documentation links');
