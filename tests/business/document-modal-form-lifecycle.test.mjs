import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const componentSource = readFileSync(
  'src/business/domains/documents/DocumentModalForm.tsx',
  'utf8',
);
const formDrawerSource = readFileSync(
  'src/business/domains/documents/FormDrawer.tsx',
  'utf8',
);

describe('DocumentModalForm lifecycle contract', () => {
  let vite;
  let markDocumentModalFormDirty;
  let registerDocumentModalFormDirtyMarker;

  before(async () => {
    vite = await createServer({
      configFile: 'vite.config.ts',
      server: { middlewareMode: true },
      appType: 'custom',
    });
    ({
      markDocumentModalFormDirty,
      registerDocumentModalFormDirtyMarker,
    } = await vite.ssrLoadModule(
      '/src/business/domains/documents/DocumentModalFormLifecycle.ts',
    ));
  });

  after(async () => {
    await vite?.close();
  });

  it('routes programmatic dirty notifications to the matching form only', () => {
    const form = { getFieldsValue() {} };
    const otherForm = { getFieldsValue() {} };
    let dirtyUpdates = 0;
    const unregister = registerDocumentModalFormDirtyMarker(form, () => {
      dirtyUpdates += 1;
    });

    markDocumentModalFormDirty(otherForm);
    assert.equal(dirtyUpdates, 0);

    markDocumentModalFormDirty(form);
    assert.equal(dirtyUpdates, 1);

    unregister();
    markDocumentModalFormDirty(form);
    assert.equal(dirtyUpdates, 1);
  });

  it('compares form values with the initialization snapshot', () => {
    assert.match(componentSource, /onInit=\{handleInit\}/);
    assert.match(componentSource, /cloneFormSnapshot\(/);
    assert.match(componentSource, /areFormSnapshotsEqual\(/);
    assert.match(componentSource, /registerDocumentModalFormDirtyMarker/);
    assert.match(
      componentSource,
      /afterOpenChange: \(nextOpen\) => \{[\s\S]*?modalProps\?\.afterOpenChange\?\.\(nextOpen\)[\s\S]*?captureFormBaseline\(\)/,
    );
  });

  it('moves focus to the first invalid field in the full-screen adapter', () => {
    assert.match(
      formDrawerSource,
      /variant === 'documentModal'[\s\S]*?scrollToFirstError=\{\{ behavior: 'smooth', block: 'center', focus: true \}\}/,
    );
  });
});
