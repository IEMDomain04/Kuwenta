const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const original = Module._load;
let granted = true, failWrite = false, failShare = false, available = true;
const calls = [];
Module._load = function(name, ...args) {
  if (name === 'expo-file-system/legacy') return {
    cacheDirectory: 'file:///cache/', EncodingType: { Base64: 'base64' },
    StorageAccessFramework: {
      requestDirectoryPermissionsAsync: async () => ({ granted, directoryUri: 'content://chosen-folder' }),
      createFileAsync: async (...args) => { calls.push(['create', ...args]); return 'content://new-image'; },
    },
    writeAsStringAsync: async (...args) => { calls.push(['write', ...args]); if (failWrite) throw new Error('Write failed'); },
    deleteAsync: async (...args) => { calls.push(['delete', ...args]); },
  };
  if (name === 'expo-sharing') return {
    isAvailableAsync: async () => available,
    shareAsync: async (...args) => { calls.push(['share', ...args]); if (failShare) throw new Error('Share failed'); },
  };
  if (name === 'expo-crypto') return { randomUUID: () => 'unique' };
  return original.call(this, name, ...args);
};
after(() => { Module._load = original; });
const { saveRecapImage, shareRecapImage } = require('../../.expo/finance-tests/reporting/recap-image.js');
test('saving requests a folder and writes a PNG as base64, not literal base64 text', async () => {
  calls.length = 0;
  assert.equal(await saveRecapImage('PNG-DATA', '2026-11'), true);
  assert.deepEqual(calls[0], ['create', 'content://chosen-folder', 'kuwenta-recap-2026-11', 'image/png']);
  assert.deepEqual(calls[1], ['write', 'content://new-image', 'PNG-DATA', { encoding: 'base64' }]);
  assert.ok(!calls.some(row => row[0] === 'delete'));
});
test('cancelling the folder picker creates nothing and does not report a saved image', async () => {
  calls.length = 0; granted = false;
  try { assert.equal(await saveRecapImage('PNG', '2026-11'), false); assert.equal(calls.length, 0); }
  finally { granted = true; }
});
test('failed saving cleans up only the new partial file', async () => {
  calls.length = 0; failWrite = true;
  try { await assert.rejects(() => saveRecapImage('PNG', '2026-11'), /Write failed/); assert.equal(calls.at(-1)[1], 'content://new-image'); }
  finally { failWrite = false; }
});
test('sharing uses a temporary PNG and cleans up on success and failure', async () => {
  for (const failure of [false, true]) {
    calls.length = 0; failShare = failure;
    try {
      if (failure) await assert.rejects(() => shareRecapImage('PNG', '2026-11'), /Share failed/);
      else await shareRecapImage('PNG', '2026-11');
      assert.equal(calls.find(row => row[0] === 'share')[2].mimeType, 'image/png');
      assert.deepEqual(calls.at(-1), ['delete', 'file:///cache/kuwenta-recap-2026-11-unique.png', { idempotent: true }]);
    } finally { failShare = false; }
  }
});
test('unavailable sharing creates no file', async () => {
  calls.length = 0; available = false;
  try { await assert.rejects(() => shareRecapImage('PNG', '2026-11'), /unavailable/); assert.equal(calls.length, 0); }
  finally { available = true; }
});
