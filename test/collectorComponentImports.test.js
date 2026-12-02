import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/pages/Collectors.jsx', import.meta.url), 'utf8');

test('Collector Management imports the shared Button used by its admin actions', () => {
  assert.match(source, /import Button from ['"]\.\.\/components\/common\/Button['"]/);
  assert.match(source, /<Button\b/);
});

test('Collector Management imports the components it renders', () => {
  const renderedComponents = [...source.matchAll(/<([A-Z][A-Za-z0-9]*)\b/g)].map((match) => match[1]);
  const importedComponents = [...source.matchAll(/import\s+([A-Z][A-Za-z0-9]*)\s+from\s+['"][^'"]+['"]/g)].map((match) => match[1]);

  for (const component of new Set(renderedComponents)) {
    assert.ok(importedComponents.includes(component), `Expected ${component} to be imported`);
  }
});
