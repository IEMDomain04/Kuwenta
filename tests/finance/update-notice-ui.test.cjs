const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const settle = () => new Promise(setImmediate);
function harness({ enabled = true, pending = false, reload = () => new Promise(() => {}) } = {}) {
  const hooks = []; let cursor = 0, reloads = 0;
  const update = { isUpdatePending: pending, downloadedUpdate: { updateId: 'update-a' } };
  const jsx = (type, props) => ({ type, props });
  const state = initial => { const i = cursor++; if (!(i in hooks)) hooks[i] = initial; return [hooks[i], value => hooks[i] = value]; };
  const sandbox = { exports: {}, require(name) {
    if (name === 'react') return { useState: state, useRef: value => state({ current: value })[0] };
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (name === 'react-native') return { View: 'View' };
    if (name === 'expo-updates') return { isEnabled: enabled, useUpdates: () => update, reloadAsync: () => { reloads++; return reload(); } };
    if (name === '@react-native-vector-icons/ionicons') return { Ionicons: 'Icon' };
    if (name === '@/components/themed-text') return { ThemedText: 'Text' };
    if (name === '@/hooks/use-theme') return { useTheme: () => ({}) };
    if (name === '../shared/ui') return { ActionButton: 'Button' };
    throw new Error(name);
  } };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/features/finance/components/home/update-notice.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, sandbox);
  function render(busy = false) {
    cursor = 0; const nodes = [];
    function walk(node) { if (Array.isArray(node)) return node.forEach(walk); if (!node?.props) return; nodes.push(node); walk(node.props.children); }
    const tree = sandbox.exports.UpdateNotice({ busy }); walk(tree);
    return { tree, nodes, button: label => nodes.find(node => node.props.label === label) };
  }
  return { render, update, reloads: () => reloads };
}

test('update notice waits for a downloaded update and stays hidden when updates are disabled', () => {
  const h = harness(); assert.equal(h.render().tree, null);
  h.update.isUpdateAvailable = true; assert.equal(h.render().tree, null);
  h.update.isUpdatePending = true;
  assert.ok(h.render().button('Restart now')); assert.equal(h.reloads(), 0);
  assert.equal(harness({ enabled: false, pending: true }).render().tree, null);
});

test('Later dismisses only this update without reloading, and a newer update can show a notice', () => {
  const h = harness({ pending: true });
  h.render().button('Later').props.onPress();
  assert.equal(h.render().tree, null); assert.equal(h.reloads(), 0);
  h.update.downloadedUpdate = { updateId: 'update-b' };
  assert.ok(h.render().button('Restart now'));
});

test('restart waits for saving to finish and ignores repeated taps', () => {
  const h = harness({ pending: true });
  let view = h.render(true);
  assert.equal(view.button('Restart now').props.disabled, true);
  view.button('Restart now').props.onPress(); assert.equal(h.reloads(), 0);
  view = h.render(); view.button('Restart now').props.onPress(); view.button('Restart now').props.onPress();
  assert.equal(h.reloads(), 1);
  assert.equal(h.render().button('Restarting...').props.disabled, true);
  assert.equal(h.render().button('Later').props.disabled, true);
});

test('failed restart displays an explanation and allows retry or Later', async () => {
  const h = harness({ pending: true, reload: async () => { throw new Error('native reload failed'); } });
  h.render().button('Restart now').props.onPress(); await settle();
  let view = h.render();
  assert.ok(view.nodes.some(node => node.props.children === 'Could not restart. Try again, or close and reopen the app.'));
  assert.equal(view.button('Restart now').props.disabled, false);
  view.button('Restart now').props.onPress(); await settle(); assert.equal(h.reloads(), 2);
  h.render().button('Later').props.onPress(); assert.equal(h.render().tree, null);
});
