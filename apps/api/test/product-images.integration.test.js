const baseUrl = process.env.TEST_API_URL ?? 'http://localhost:8080/api';
const origin = new URL(baseUrl).origin;

// 1x1 transparent PNG
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

let cookie;
let productId;
let name;

beforeAll(async () => {
  const login = await fetch(`${baseUrl}/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test-admin', password: 'test-password-123' }),
  });
  expect(login.status).toBe(200);
  cookie = login.headers.get('set-cookie').split(';')[0];
  name = `Image ${crypto.randomUUID()}`;
  const created = await fetch(`${baseUrl}/admin/products`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({
      name: { en: name, es: 'Imagen' },
      description: { en: 'A product', es: 'Un producto' },
      category: 'tops',
      variant: { size: 'M', color: 'black', priceCents: 1000, stock: 5 },
    }),
  });
  productId = (await created.json()).id;
});

const upload = (body, headers = {}, id = productId) => fetch(`${baseUrl}/admin/products/${id}/image`, {
  method: 'PUT',
  headers: { cookie, ...headers },
  body,
});

test('an anonymous visitor cannot upload an image', async () => {
  const response = await fetch(`${baseUrl}/admin/products/${productId}/image`, {
    method: 'PUT', headers: { 'content-type': 'image/png' }, body: png,
  });
  expect(response.status).toBe(401);
});

test('an uploaded image is stored in S3 and served to shoppers', async () => {
  const response = await upload(png, { 'content-type': 'image/png' });
  expect(response.status).toBe(200);
  const [product] = await (await fetch(`${baseUrl}/products?search=${encodeURIComponent(name)}`)).json();
  expect(product.imageUrl).toMatch(/^\/images\/products\/.+\.png$/);
  const image = await fetch(`${origin}${product.imageUrl}`);
  expect(image.status).toBe(200);
  expect(image.headers.get('content-type')).toBe('image/png');
  expect(Buffer.from(await image.arrayBuffer())).toEqual(png);
});

test('products without an image expose a null imageUrl', async () => {
  const [product] = await (await fetch(`${baseUrl}/products?search=Essential`)).json();
  expect(product.imageUrl).toBeNull();
});

test('replacing the image removes the previous object', async () => {
  const first = await (await fetch(`${baseUrl}/products?search=${encodeURIComponent(name)}`)).json();
  const oldUrl = first[0].imageUrl;
  expect((await upload(png, { 'content-type': 'image/png' })).status).toBe(200);
  const second = await (await fetch(`${baseUrl}/products?search=${encodeURIComponent(name)}`)).json();
  expect(second[0].imageUrl).not.toBe(oldUrl);
  expect((await fetch(`${origin}${oldUrl}`)).status).toBe(404);
});

test('invalid uploads are rejected', async () => {
  expect((await upload(png, { 'content-type': 'text/plain' })).status).toBe(415);
  expect((await upload(Buffer.from('not an image'), { 'content-type': 'image/png' })).status).toBe(400);
  expect((await upload(Buffer.alloc(3 * 1024 * 1024, 1), { 'content-type': 'image/png' })).status).toBe(413);
  expect((await upload(png, { 'content-type': 'image/png' }, 'missing')).status).toBe(404);
});
