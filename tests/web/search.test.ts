import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { products, featuredProducts } from '../../app/src/data/catalogue';
import { keywordSearch, neuralSearch, validateRanking, validateEndpoint } from '../../app/src/lib/search';

test('a specific watch query ranks the matching watch first', () => {
  assert.equal(keywordSearch('minimal black watch', featuredProducts)[0].product.id, 'watch-noir');
});
test('unmatched queries return no results and blank queries retain catalogue order', () => {
  assert.deepEqual(keywordSearch('qzxvnonexistent', products), []);
  assert.deepEqual(keywordSearch('', products).map(result => result.product.id), products.map(product => product.id));
});
test('model ranking preserves the service ordering rather than inventing or sorting scores', () => {
  const results = validateRanking({ results: [{ id: 'watch-silver', score: 0.1 }, { id: 'watch-noir', score: 0.9 }] }, products);
  assert.deepEqual(results.map(result => result.product.id), ['watch-silver', 'watch-noir']);
  assert.deepEqual(validateRanking({ results: [] }, products), []);
});
test('unknown ids, duplicate ids, and invalid scores cannot masquerade as model results', () => {
  for (const payload of [{ nope: [] }, { results: [{ id: 'missing', score: 1 }] }, { results: [{ id: 'watch-noir', score: NaN }] }, { results: [{ id: 'watch-noir', score: '0.8' }] }, { results: [{ id: 'watch-noir', score: 1 }, { id: 'watch-noir', score: 2 }] }]) {
    assert.throws(() => validateRanking(payload, products));
  }
});
test('endpoint validation rejects unsafe schemes and embedded credentials', () => {
  assert.equal(validateEndpoint('http://localhost:8000/rank'), 'http://localhost:8000/rank');
  assert.throws(() => validateEndpoint('javascript:alert(1)'));
  assert.throws(() => validateEndpoint('https://user:password@example.com/rank'));
});

test('the expanded demo has unique product IDs and real local photographs', () => {
  assert.ok(products.length === 2000, 'The catalogue should offer meaningful variety beyond the initial design fixtures.');
  assert.equal(new Set(products.map(product => product.id)).size, products.length);
  assert.ok(products.filter(product => product.category === 'Watches').length >= 30, 'Offer at least 30 real watch choices.');
  for (const category of ['Appliances', 'Music', 'Toys', 'Pets', 'Outdoor']) {
    assert.ok(products.some(product => product.category === category), `Missing product variety: ${category}`);
  }
  for (const product of products) {
    assert.ok(product.name.trim() && product.description.trim());
    assert.ok(existsSync(path.join(process.cwd(), 'app', 'public', product.image)), `Missing image for ${product.id}`);
  }
});

test('the API adapter sends the full catalogue and displays only returned product IDs', async () => {
  const originalFetch = globalThis.fetch;
  let sent: Record<string, unknown> | undefined;
  globalThis.fetch = async (_input, options) => {
    assert.equal(options?.credentials, 'same-origin');
    sent = JSON.parse(String(options?.body));
    return new Response(JSON.stringify({ results: [{ id: products[1].id, score: 0.42 }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const ranked = await neuralSearch('wireless headphones', products, 'http://localhost:8000/rank');
    assert.equal(sent?.query, 'wireless headphones');
    assert.equal((sent?.candidates as unknown[]).length, products.length);
    assert.deepEqual(ranked.map(result => result.product.id), [products[1].id]);
  } finally { globalThis.fetch = originalFetch; }
});

import { shortlist, cachedRanking } from '../../app/src/lib/search';

test('fast ranking bounds the pool and keeps semantic fallback', () => {
  const hits = keywordSearch('everyday backpack', products);
  assert.deepEqual(shortlist(hits, products), hits.slice(0, 64).map(hit => hit.product));
  assert.equal(shortlist(hits, products).length, 64);
  assert.equal(shortlist([], products), products);
});

test('cache isolates endpoints and candidates and retries failed calls', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    if (++calls === 1) return new Response(null, {status: 503});
    return Response.json({results: [{id: products[0].id, score: 1}]});
  });
  const run = (size = 1, path = 'rank') => cachedRanking('watch', products.slice(0, size), 'https://example.org/' + path, new AbortController().signal);
  await assert.rejects(run(), /503/);
  await run();
  await run();
  assert.equal(calls, 2);
  await run(2);
  await run(2, 'other');
  assert.equal(calls, 4);
});
