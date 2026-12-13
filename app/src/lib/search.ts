import type { Product, RankedProduct } from '../types';

const stopWords = new Set(['a', 'an', 'the', 'for', 'and', 'or', 'with', 'to', 'of', 'my', 'me', 'i', 'want', 'some']);

export function tokenize(text: string): string[] {
  return (text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter(word => !stopWords.has(word))
    .map(word => word === 'watches' ? 'watch' : word.length > 4 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);
}

/** A real lexical BM25 baseline; this is deliberately not presented as a neural model. */
export function keywordSearch(query: string, catalogue: Product[]): RankedProduct[] {
  const terms = [...new Set(tokenize(query))];
  if (!terms.length) return query.trim() ? [] : catalogue.map(product => ({ product, score: 0 }));
  const documents = catalogue.map(product => tokenize(`${product.name} ${product.category} ${product.subtitle} ${product.description}`));
  const averageLength = documents.reduce((sum, tokens) => sum + tokens.length, 0) / Math.max(documents.length, 1);
  const frequencies = new Map(terms.map(term => [term, documents.filter(tokens => tokens.includes(term)).length]));
  return catalogue.map((product, index) => {
    const tokens = documents[index];
    const score = terms.reduce((sum, term) => {
      const count = tokens.filter(token => token === term).length;
      if (!count) return sum;
      const df = frequencies.get(term) ?? 0;
      const idf = Math.log(1 + (catalogue.length - df + 0.5) / (df + 0.5));
      const denominator = count + 1.2 * (0.25 + 0.75 * tokens.length / Math.max(averageLength, 1));
      return sum + idf * count * 2.2 / denominator;
    }, 0);
    return { product, score };
  }).filter(result => result.score > 0).sort((a, b) => b.score - a.score);
}

export function validateRanking(payload: unknown, catalogue: Product[]): RankedProduct[] {
  if (!payload || typeof payload !== 'object' || !('results' in payload) || !Array.isArray(payload.results)) {
    throw new Error('The model response needs a results array. Check the API contract.');
  }
  const seen = new Set<string>();
  const byId = new Map(catalogue.map(product => [product.id, product]));
  return payload.results.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('id' in item) || typeof item.id !== 'string' || !('score' in item) || typeof item.score !== 'number' || !Number.isFinite(item.score)) {
      throw new Error('Each model result needs a product id and a finite numeric score.');
    }
    const product = byId.get(item.id);
    if (!product || seen.has(item.id)) throw new Error('The model returned an unknown or duplicate product id.');
    seen.add(item.id);
    return { product, score: item.score, relevance: 'relevance' in item && typeof item.relevance === 'string' ? item.relevance : undefined };
  });
}

export function validateEndpoint(value: string): string {
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error('Enter a complete API URL, such as http://localhost:8000/rank.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Use an HTTP or HTTPS endpoint without credentials in the URL.');
  if (typeof location !== 'undefined' && location.protocol === 'https:' && url.protocol === 'http:') {
    throw new Error('This HTTPS website needs an HTTPS model endpoint. Use your local website preview for an HTTP localhost model.');
  }
  return url.toString();
}

export async function neuralSearch(query: string, catalogue: Product[], endpoint: string, signal?: AbortSignal): Promise<RankedProduct[]> {
  const url = validateEndpoint(endpoint);
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) controller.abort();
  const timeout = setTimeout(abort, 90000);
  try {
    const response = await fetch(url, {
      // Keep an existing deployment login for this origin; external APIs receive no cookies.
      method: 'POST', credentials: 'same-origin', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, top_k: catalogue.length, candidates: catalogue.map(product => ({ id: product.id, title: product.name, description: product.description, category: product.category, color: product.color, material: product.material })) }),
    });
    if (response.status === 401 || response.status === 403) throw new Error(`Model access was denied (${response.status}). Sign in to this deployment or open the public production website, then retry.`);
    if (response.status === 405) throw new Error('The ranking URL points to a static website. Connect the model API at /api/rank, or http://127.0.0.1:8000/api/rank locally.');
    if (!response.ok) throw new Error(`Model request failed (${response.status}). Check your service and CORS settings.`);
    return validateRanking(await response.json(), catalogue);
  } catch (error) {
    if (signal?.aborted) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('The model took longer than 90 seconds to respond. Please try again.');
    if (error instanceof TypeError) throw new Error('Could not reach the model. Check the endpoint, network connection and CORS settings.');
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export function shortlist(matches: RankedProduct[], pool: Product[]): Product[] {
  if (!matches.length || pool.length <= 64) return pool;
  return matches.slice(0, 64).map(match => match.product);
}

// Catalogue records are immutable for the lifetime of this page.
const rankings = new Map<string, { expires: number; results: RankedProduct[] }>();

export async function cachedRanking(query: string, candidates: Product[], endpoint: string, signal: AbortSignal) {
  signal.throwIfAborted();
  if (!candidates.length) return [];
  const key = JSON.stringify([endpoint, query, candidates.map(item => item.id)]);
  const hit = rankings.get(key);
  if (hit && hit.expires > Date.now()) return hit.results;
  const results = await neuralSearch(query, candidates, endpoint, signal);
  signal.throwIfAborted();
  if (results.length) {
    rankings.delete(key);
    if (rankings.size >= 20) rankings.delete(rankings.keys().next().value!);
    rankings.set(key, { results, expires: Date.now() + 300_000 });
  }
  return results;
}
