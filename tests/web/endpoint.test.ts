import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveModelEndpoint } from '../../app/src/lib/endpoint';

test('Live Server, Vite and local previews connect to the Python API', () => {
  for (const origin of ['http://127.0.0.1:5500', 'http://localhost:5173', 'http://127.0.0.1:4173', 'http://127.0.0.1:8000']) {
    assert.equal(resolveModelEndpoint({ origin }), 'http://127.0.0.1:8000/api/rank');
  }
});

test('deployed sites use their own Vercel API by default', () => {
  assert.equal(resolveModelEndpoint({ origin: 'https://smart-shop.vercel.app' }), 'https://smart-shop.vercel.app/api/rank');
});

test('saved static-server endpoints and old same-origin routes migrate automatically', () => {
  for (const port of ['5500', '5173', '4173']) {
    assert.equal(resolveModelEndpoint({ origin: 'http://127.0.0.1:5500', storedEndpoint: `http://127.0.0.1:${port}/rank` }), 'http://127.0.0.1:8000/api/rank');
  }
  assert.equal(resolveModelEndpoint({ origin: 'https://smart-shop.vercel.app', storedEndpoint: 'https://smart-shop.vercel.app/rank' }), 'https://smart-shop.vercel.app/api/rank');
});

test('explicit remote endpoints and intentional disconnects remain respected', () => {
  const origin = 'https://smart-shop.vercel.app';
  assert.equal(resolveModelEndpoint({ origin, storedEndpoint: '' }), '');
  assert.equal(resolveModelEndpoint({ origin, configuredEndpoint: 'https://model.example/rank' }), 'https://model.example/rank');
  assert.equal(resolveModelEndpoint({ origin, storedEndpoint: 'https://custom.example/rank' }), 'https://custom.example/rank');
  assert.equal(resolveModelEndpoint({ origin, storedEndpoint: 'http://127.0.0.1:8000/rank' }), `${origin}/api/rank`);
});
