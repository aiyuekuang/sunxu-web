import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let vite;
let PageFilterBar;

before(async () => {
  vite = await createServer({
    configFile: 'vite.lib.config.ts',
    ssr: { noExternal: ['@ant-design/pro-components'] },
    server: { middlewareMode: true },
    appType: 'custom',
  });
  ({ PageFilterBar } = await vite.ssrLoadModule('/src/components/PageFilterBar.tsx'));
});

after(async () => {
  await vite?.close();
});

const schema = {
  ariaLabel: '筛选条件',
  fields: [{ key: 'keyword', label: '关键字', control: 'text' }],
};
const value = { keyword: '产品' };

test('submit mode renders the default actions and change mode ignores the slot', () => {
  const props = { schema, value, onChange() {} };
  const defaults = renderToStaticMarkup(createElement(PageFilterBar, { ...props, applyMode: 'submit' }));
  assert.match(defaults, />重\s*置</);
  assert.match(defaults, />查\s*询</);

  renderToStaticMarkup(createElement(PageFilterBar, {
    ...props,
    renderSubmitActions: () => assert.fail('change mode must not render submit actions'),
  }));
});

test('custom submit actions replace defaults and use the component callbacks', () => {
  const calls = [];
  let actions;
  const markup = renderToStaticMarkup(createElement(PageFilterBar, {
    schema,
    value,
    applyMode: 'submit',
    onChange: (next) => calls.push(['change', next]),
    onSubmit: (next) => calls.push(['submit', next]),
    onReset: () => calls.push(['reset']),
    renderSubmitActions: (handlers) => {
      actions = handlers;
      return createElement('button', { type: 'button', onClick: handlers.submit }, '查看结果');
    },
  }));

  assert.match(markup, />查看结果</);
  assert.doesNotMatch(markup, />重\s*置<|>查\s*询</);
  actions.submit();
  actions.reset();
  assert.deepEqual(calls, [['change', value], ['submit', value], ['reset']]);
});
