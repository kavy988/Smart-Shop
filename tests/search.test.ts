import { test } from 'node:test';
import assert from 'node:assert/strict';
import { products } from '../src/data/catalogue';
import { keywordSearch, validateRanking, validateEndpoint } from '../src/lib/search';

test('a specific watch query ranks the matching watch first', () => {
  assert.equal(keywordSearch('minimal black watch', products)[0].product.id, 'watch-noir');
});
test('unmatched queries return no results and blank queries retain catalogue order', () => {
  assert.deepEqual(keywordSearch('interstellar pineapple', products), []);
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
