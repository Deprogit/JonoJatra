import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, posix } from 'node:path';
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
assert.equal(json('package-lock.json').version, APP_VERSION);
assert.equal(json('package-lock.json').packages?.['']?.version, APP_VERSION);
for (const id of ['header', 'hero', 'footer']) {
  assert.ok(read('index.html').includes(id + '-app-version">' + APP_VERSION + '<'), id);
}
for (const folder of ['.github/ISSUE_TEMPLATE', '.github/workflows']) {
  for (const name of readdirSync(folder).filter(n => n.endsWith('.yml'))) {
    const doc = parse(read(folder + '/' + name));
    if (folder === '.github/ISSUE_TEMPLATE' && name === 'config.yml') {
      assert.ok(typeof doc.blank_issues_enabled === 'boolean' && Array.isArray(doc.contact_links), name);
    } else {
      assert.ok(doc.name && (doc.jobs || doc.body?.length), name);
    }
  }
}
const dependabot = parse(read('.github/dependabot.yml'));
assert.ok(dependabot.version === 2 && Array.isArray(dependabot.updates) && dependabot.updates.length > 0, 'dependabot.yml');
const docFiles = [
  'README.md', 'README.bn.md', 'CONTRIBUTING.md', 'THIRD_PARTY_NOTICES.md',
  'CHANGELOG.md', 'PRIVACY.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'SUPPORT.md',
  ...readdirSync('docs').filter(n => n.endsWith('.md')).map(n => 'docs/' + n)
];
for (const file of docFiles) {
  const base = dirname(file);
  for (const [, link] of read(file).matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
    if (/^(https?:\/\/|mailto:|tel:)/.test(link)) continue;
    const target = base === '.' ? link : posix.normalize(posix.join(base, link));
    read(target);
    if (file === 'THIRD_PARTY_NOTICES.md') assert.ok(files.includes(target), target);
  }
}
console.log('Validated JSON, record schema, JS syntax, versions, YAML and documentation links');
