import { expect, test } from '@playwright/test';

test('administrator can sign in and sign out', async ({ page }) => {
  await page.goto('/admin');
  await page.getByLabel('Username').fill('test-admin');
  await page.getByLabel('Password').fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Signed in as test-admin')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByLabel('Password')).toBeVisible();
});

test('administrator creates a product visible in the store', async ({ page }) => {
  const name = `Coat ${Date.now()}`;
  await page.goto('/admin');
  await page.getByLabel('Username').fill('test-admin');
  await page.getByLabel('Password').fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Name in English').fill(name);
  await page.getByLabel('Name in Spanish').fill('Abrigo de prueba');
  await page.getByLabel('Description in English').fill('Lightweight coat');
  await page.getByLabel('Description in Spanish').fill('Abrigo ligero');
  await page.getByLabel('Price (€)', { exact: true }).fill('45.99');
  await page.getByLabel('Stock', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Create product' }).click();
  await expect(page.getByText('Product created')).toBeVisible();
  await page.getByRole('link', { name: 'Back to store' }).click();
  await page.getByRole('textbox', { name: 'Search' }).fill(name);
  await expect(page.getByRole('heading', { name })).toBeVisible();
});

test('administrator updates stock and deletes a product from the list', async ({ page }) => {
  const name = `Managed ${Date.now()}`;
  await page.goto('/admin');
  await page.getByLabel('Username').fill('test-admin');
  await page.getByLabel('Password').fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Name in English').fill(name);
  await page.getByLabel('Name in Spanish').fill('Gestionado');
  await page.getByLabel('Description in English').fill('Managed product');
  await page.getByLabel('Description in Spanish').fill('Producto gestionado');
  await page.getByLabel('Price (€)', { exact: true }).fill('10');
  await page.getByLabel('Stock', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Create product' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await page.getByLabel(`${name} M black stock`).fill('12');
  await page.getByRole('button', { name: `Save ${name} M black` }).click();
  await expect(page.getByText('Variant saved')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel(`${name} M black stock`)).toHaveValue('12');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: `Delete ${name}` }).click();
  await expect(page.getByRole('heading', { name })).toHaveCount(0);
});

test('administrator adds a variant that shoppers can pick', async ({ page }) => {
  const name = `Variant ${Date.now()}`;
  await page.goto('/admin');
  await page.getByLabel('Username').fill('test-admin');
  await page.getByLabel('Password').fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Name in English').fill(name);
  await page.getByLabel('Name in Spanish').fill('Variante');
  await page.getByLabel('Description in English').fill('Product with variants');
  await page.getByLabel('Description in Spanish').fill('Producto con variantes');
  await page.getByLabel('Price (€)', { exact: true }).fill('10');
  await page.getByLabel('Stock', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Create product' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await page.getByLabel(`${name} new size`).selectOption('L');
  await page.getByLabel(`${name} new color`).selectOption('white');
  await page.getByLabel(`${name} new price (€)`).fill('12.50');
  await page.getByLabel(`${name} new stock`).fill('4');
  await page.getByRole('button', { name: `Add variant to ${name}` }).click();
  await expect(page.getByText('Variant added')).toBeVisible();
  await expect(page.getByLabel(`${name} L white stock`)).toHaveValue('4');
});

test('administrator uploads an image that the store displays', async ({ page }) => {
  const name = `Photo ${Date.now()}`;
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
  );
  await page.goto('/admin');
  await page.getByLabel('Username').fill('test-admin');
  await page.getByLabel('Password').fill('test-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Name in English').fill(name);
  await page.getByLabel('Name in Spanish').fill('Foto');
  await page.getByLabel('Description in English').fill('Product with a photo');
  await page.getByLabel('Description in Spanish').fill('Producto con foto');
  await page.getByLabel('Price (€)', { exact: true }).fill('10');
  await page.getByLabel('Stock', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Create product' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await page.getByLabel(`${name} image`).setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Image saved')).toBeVisible();
  await page.getByRole('link', { name: 'Back to store' }).click();
  await page.getByRole('textbox', { name: 'Search' }).fill(name);
  const image = page.getByRole('img', { name });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(1);
});
