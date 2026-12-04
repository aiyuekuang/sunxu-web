import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { componentLayers, searchComponentCatalog } from '../examples/catalog/componentCatalog.ts';
import { PAGE_CONTRACTS, USE_CONTRACTS } from './eslint-plugin-sunxu-web/index.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const packageExports = JSON.parse(read('package.json')).exports;
const catalogFile = 'component-catalog.json';
const eslintPackage = JSON.parse(read('tooling/eslint-plugin-sunxu-web/package.json'));
const catalogApp = read('examples/catalog/CatalogApp.tsx');
const demoRoutes = new Set([...catalogApp.matchAll(/\bkey: '([^']+)'/g)].map((match) => match[1]));
const knownNames = new Set();
const reactComponentTypes = new Set(['react.forward_ref', 'react.memo', 'react.lazy'].map(Symbol.for));
const publicEntries = new Map();

function isComponentExport(name, value) {
  return /^[A-Z][A-Za-z0-9]+$/.test(name) &&
    (typeof value === 'function' || reactComponentTypes.has(value?.$$typeof));
}

for (const [subpath, entry] of Object.entries(packageExports)) {
  if (entry.types) publicEntries.set(subpath, await import(`sunxu-web${subpath.slice(1)}`));
}

function checkPublicExport({ name, source, layer }) {
  const subpath = source === 'sunxu-web' ? '.' : source.replace(/^sunxu-web\//, './');
  assert.ok(publicEntries.has(subpath), `${name} points to a private package path: ${source}`);
  assert.equal(layer === 'business', subpath.startsWith('./business'), `${name} has the wrong layer for ${source}`);
  const entry = publicEntries.get(subpath);
  assert.ok(Object.hasOwn(entry, name) && isComponentExport(name, entry[name]), `${source} does not export the component ${name}`);
  return entry[name];
}

function checkRole(entry, marker, contracts) {
  for (const role of entry[marker] ?? []) {
    assert.ok(contracts[role]?.some(({ name, source }) => name === entry.name && source === entry.source),
      `${entry.name} is missing from the ESLint ${marker} contract ${role}`);
  }
}

assert.ok(eslintPackage.files.includes(catalogFile), 'The ESLint package must ship its component catalog.');
const entries = searchComponentCatalog('');
assert.ok(entries.length > 0, 'The catalog must list public components.');
const registered = new Map();
for (const entry of entries) {
  assert.ok(entry.name && entry.summary, 'Component name and responsibility are required.');
  assert.ok(Object.hasOwn(componentLayers, entry.layer), `${entry.name} uses an unknown component layer`);
  assert.ok(!knownNames.has(entry.name), `${entry.name} is registered more than once`);
  knownNames.add(entry.name);
  if (entry.demo) assert.ok(demoRoutes.has(entry.demo), `${entry.name} points to an unknown example route`);
  registered.set(entry.name, checkPublicExport(entry));
  checkRole(entry, 'pages', PAGE_CONTRACTS);
  checkRole(entry, 'features', USE_CONTRACTS);
}

for (const [subpath, entry] of publicEntries) {
  for (const [name, value] of Object.entries(entry)) {
    if (!isComponentExport(name, value)) continue;
    assert.ok(registered.has(name), `Public component ${subpath}#${name} is missing from the catalog.`);
    assert.equal(value, registered.get(name), `Public entry ${subpath} exports a different implementation of ${name}.`);
  }
}

const namesFor = (entries) => entries.map(({ name }) => name);
assert.ok(namesFor(PAGE_CONTRACTS.list).includes('ProTableSun'));
assert.deepEqual(namesFor(USE_CONTRACTS['standard-list']), ['ProTableSun']);
assert.deepEqual(namesFor(USE_CONTRACTS['list-query']), ['ProTableSun']);
assert.deepEqual(new Set(namesFor(USE_CONTRACTS['page-filters'])), new Set(['PageFilterBar', 'FilterBar']));
assert.deepEqual(new Set(namesFor(USE_CONTRACTS.filters)), new Set(['ProTableSun', 'PageFilterBar', 'FilterBar']));
assert.deepEqual(namesFor(USE_CONTRACTS['schema-form']), ['SchemaForm']);
for (const query of ['ProTableSun', 'PageFilterBar', 'SchemaForm', 'WarehouseRemoteSelect']) {
  const match = searchComponentCatalog(query).find((entry) => entry.name === query);
  assert.ok(match?.demo, `${query} must be discoverable in search and link to an example`);
}
assert.ok(searchComponentCatalog('FormSchema 录入').some((entry) => entry.name === 'SchemaForm'));
assert.ok(searchComponentCatalog('FormSchemaForRenderers').some((entry) => entry.name === 'SchemaForm'));
assert.ok(searchComponentCatalog('ListSchemaForRenderers').some((entry) => entry.name === 'ProTableSun'));
assert.ok(searchComponentCatalog('@sunxu-use page-filters').some((entry) => entry.name === 'PageFilterBar'));

console.log(`Verified ${entries.length} public component entries, example routes, search and ESLint contracts.`);
