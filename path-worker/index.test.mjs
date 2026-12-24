import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.mjs';

test('serves mounted assets and falls back only for page navigation', async () => {
  const paths = [];
  const env = { ASSETS: { async fetch(request) {
    const path = new URL(request.url).pathname;
    paths.push(path);
    return new Response(path, { status: path === '/index.html' ? 200 : 404 });
  } } };
  const page = await worker.fetch(new Request('https://anticeil.com/chat/channels/123',
    { headers: { Accept: 'text/html' } }), env);
  assert.equal(page.status, 200);
  assert.deepEqual(paths, ['/channels/123', '/index.html']);
  const asset = await worker.fetch(new Request('https://anticeil.com/chat/assets/missing.js'), env);
  assert.equal(asset.status, 404);
  const outside = await worker.fetch(new Request('https://anticeil.com/other'), env);
  assert.equal(outside.status, 404);
});
