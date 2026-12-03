import assert from 'node:assert/strict';
import { test } from 'node:test';

const baseUrl = process.env.TEST_API_URL ?? 'http://localhost:8080/api';

async function products(query = '') {
  const response = await fetch(`${baseUrl}/products${query}`);
  return { status: response.status, body: await response.json() };
}

test('catalog returns localized products with variant prices and stock', async () => {
  const { status, body } = await products();
  assert.equal(status, 200);
  const tee = body.find((product) => product.id === 'essential-tee');
  assert.equal(tee.name.es, 'Camiseta esencial');
  assert.deepEqual(tee.variants.find((variant) => variant.id === 'tee-m-white'), {
    id: 'tee-m-white', size: 'M', color: 'white', priceCents: 2599, stock: 4,
  });
});

test('filters search and require variant filters to match the same variant', async () => {
  const { body } = await products('?search=camiseta&size=M&color=white&minPrice=2599&maxPrice=2599');
  assert.deepEqual(body.map((product) => product.id), ['essential-tee']);
  assert.deepEqual(body[0].variants.map((variant) => variant.id), ['tee-m-white']);
  const mismatch = await products('?size=S&color=white');
  assert.deepEqual(mismatch.body, []);
});

test('rejects invalid and reversed prices rather than silently ignoring them', async () => {
  for (const query of ['?minPrice=-1', '?maxPrice=1.5', '?minPrice=100&maxPrice=99', '?size=S&size=M']) {
    assert.equal((await products(query)).status, 400, query);
  }
});
