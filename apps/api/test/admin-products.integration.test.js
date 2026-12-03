const baseUrl = process.env.TEST_API_URL ?? 'http://localhost:8080/api';

let cookie;

async function adminCookie() {
  const response = await fetch(`${baseUrl}/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test-admin', password: 'test-password-123' }),
  });
  expect(response.status).toBe(200);
  return response.headers.get('set-cookie').split(';')[0];
}

beforeAll(async () => {
  cookie = await adminCookie();
});

test('an anonymous visitor cannot create a product', async () => {
  const response = await fetch(`${baseUrl}/admin/products`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({}),
  });
  expect(response.status).toBe(401);
});

test('an administrator creates a product and variant that shoppers can find', async () => {
  const name = `Coat ${crypto.randomUUID()}`;
  const input = {
    name: { en: name, es: 'Abrigo de prueba' },
    description: { en: 'Lightweight coat', es: 'Abrigo ligero' },
    category: 'tops',
    variant: { size: 'M', color: 'black', priceCents: 4599, stock: 3 },
  };
  const response = await fetch(`${baseUrl}/admin/products`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  expect(response.status).toBe(201);
  const created = await response.json();
  const search = await fetch(`${baseUrl}/products?search=${encodeURIComponent(name)}`);
  const products = await search.json();
  expect(products).toEqual([expect.objectContaining({
    id: created.id,
    name: input.name,
    variants: [expect.objectContaining(input.variant)],
  })]);
});

test('invalid variants are rejected without publishing a partial product', async () => {
  const name = `Invalid ${crypto.randomUUID()}`;
  const response = await fetch(`${baseUrl}/admin/products`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      name: { en: name, es: 'Inválido' },
      description: { en: 'A product', es: 'Un producto' },
      category: 'tops',
      variant: { size: 'M', color: 'black', priceCents: 4599, stock: -1 },
    }),
  });
  expect(response.status).toBe(400);
  const search = await fetch(`${baseUrl}/products?search=${encodeURIComponent(name)}`);
  expect(await search.json()).toEqual([]);
});

async function createProduct(name) {
  const response = await fetch(`${baseUrl}/admin/products`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      name: { en: name, es: 'Producto' },
      description: { en: 'A product', es: 'Un producto' },
      category: 'tops',
      variant: { size: 'M', color: 'black', priceCents: 1000, stock: 5 },
    }),
  });
  expect(response.status).toBe(201);
  const { id } = await response.json();
  const [product] = await (await fetch(`${baseUrl}/products?search=${encodeURIComponent(name)}`)).json();
  return { id, variantId: product.variants[0].id };
}

test('an administrator updates a variant price and stock', async () => {
  const name = `Update ${crypto.randomUUID()}`;
  const { id, variantId } = await createProduct(name);
  const response = await fetch(`${baseUrl}/admin/products/${id}/variants/${variantId}`, {
    method: 'PATCH',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ priceCents: 1500, stock: 9 }),
  });
  expect(response.status).toBe(200);
  const products = await (await fetch(`${baseUrl}/products?search=${encodeURIComponent(name)}`)).json();
  expect(products[0].variants).toEqual([expect.objectContaining({ priceCents: 1500, stock: 9 })]);
});

test('updating a variant requires a session and valid values', async () => {
  const { id, variantId } = await createProduct(`Guarded ${crypto.randomUUID()}`);
  const url = `${baseUrl}/admin/products/${id}/variants/${variantId}`;
  const anonymous = await fetch(url, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: '{}' });
  expect(anonymous.status).toBe(401);
  const invalid = await fetch(url, {
    method: 'PATCH',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ stock: -1 }),
  });
  expect(invalid.status).toBe(400);
  const missing = await fetch(`${baseUrl}/admin/products/${id}/variants/nope`, {
    method: 'PATCH',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ stock: 1 }),
  });
  expect(missing.status).toBe(404);
});

test('an administrator removes a product from the public catalog', async () => {
  const name = `Delete ${crypto.randomUUID()}`;
  const { id } = await createProduct(name);
  const anonymous = await fetch(`${baseUrl}/admin/products/${id}`, { method: 'DELETE' });
  expect(anonymous.status).toBe(401);
  const response = await fetch(`${baseUrl}/admin/products/${id}`, { method: 'DELETE', headers: { cookie } });
  expect(response.status).toBe(204);
  expect(await (await fetch(`${baseUrl}/products?search=${encodeURIComponent(name)}`)).json()).toEqual([]);
  const again = await fetch(`${baseUrl}/admin/products/${id}`, { method: 'DELETE', headers: { cookie } });
  expect(again.status).toBe(404);
});

test('an administrator adds a variant to an existing product', async () => {
  const name = `Variants ${crypto.randomUUID()}`;
  const { id } = await createProduct(name);
  const url = `${baseUrl}/admin/products/${id}/variants`;
  const body = JSON.stringify({ size: 'L', color: 'white', priceCents: 1200, stock: 4 });
  const anonymous = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  expect(anonymous.status).toBe(401);
  const response = await fetch(url, { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body });
  expect(response.status).toBe(201);
  const products = await (await fetch(`${baseUrl}/products?search=${encodeURIComponent(name)}`)).json();
  expect(products[0].variants).toEqual(expect.arrayContaining([
    expect.objectContaining({ size: 'M', color: 'black' }),
    expect.objectContaining({ id: (await response.clone().json()).id, size: 'L', color: 'white', priceCents: 1200, stock: 4 }),
  ]));
});

test('adding a variant rejects duplicates, invalid values and unknown products', async () => {
  const { id } = await createProduct(`Rejects ${crypto.randomUUID()}`);
  const post = (productId, variant) => fetch(`${baseUrl}/admin/products/${productId}/variants`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(variant),
  });
  expect((await post(id, { size: 'M', color: 'black', priceCents: 1000, stock: 1 })).status).toBe(409);
  expect((await post(id, { size: 'XXL', color: 'black', priceCents: 1000, stock: 1 })).status).toBe(400);
  expect((await post('missing', { size: 'S', color: 'black', priceCents: 1000, stock: 1 })).status).toBe(404);
});
