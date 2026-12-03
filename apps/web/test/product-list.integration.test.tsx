// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { ProductList } from '../src/admin/product-list';

const product = {
  id: 'p1',
  name: { en: 'Coat', es: 'Abrigo' },
  variants: [{ id: 'v1', size: 'M', color: 'black', priceCents: 1000, stock: 5 }],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubFetch(...extra: Array<{ ok: boolean; status?: number }>) {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => [product] })
    .mockResolvedValueOnce(extra[0] ?? { ok: true })
    .mockResolvedValue({ ok: true, json: async () => [] });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

it('saves a changed price and stock for a variant', async () => {
  const fetchMock = stubFetch();
  const user = userEvent.setup();
  render(<ProductList language="en" refreshKey={0} />);
  const price = await screen.findByLabelText('Coat M black price (€)');
  await user.clear(price);
  await user.type(price, '15.50');
  const stock = screen.getByLabelText('Coat M black stock');
  await user.clear(stock);
  await user.type(stock, '9');
  await user.click(screen.getByRole('button', { name: 'Save Coat M black' }));
  expect(fetchMock).toHaveBeenCalledWith('/api/admin/products/p1/variants/v1', expect.objectContaining({
    method: 'PATCH',
    body: JSON.stringify({ priceCents: 1550, stock: 9 }),
  }));
  expect(await screen.findByRole('status')).toBeTruthy();
});

it('deletes a product only after confirmation and removes it from the list', async () => {
  const fetchMock = stubFetch();
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
  vi.stubGlobal('confirm', confirm);
  const user = userEvent.setup();
  render(<ProductList language="en" refreshKey={0} />);
  const button = await screen.findByRole('button', { name: 'Delete Coat' });
  await user.click(button);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  await user.click(button);
  expect(fetchMock).toHaveBeenCalledWith('/api/admin/products/p1', expect.objectContaining({ method: 'DELETE' }));
  await vi.waitFor(() => expect(screen.queryByRole('heading', { name: 'Coat' })).toBeNull());
});

it('adds a variant to a product and reloads the list', async () => {
  const fetchMock = stubFetch({ ok: true, status: 201 });
  const user = userEvent.setup();
  render(<ProductList language="en" refreshKey={0} />);
  await user.selectOptions(await screen.findByLabelText('Coat new size'), 'L');
  await user.selectOptions(screen.getByLabelText('Coat new color'), 'white');
  await user.type(screen.getByLabelText('Coat new price (€)'), '12,50');
  await user.type(screen.getByLabelText('Coat new stock'), '4');
  await user.click(screen.getByRole('button', { name: 'Add variant to Coat' }));
  expect(fetchMock).toHaveBeenCalledWith('/api/admin/products/p1/variants', expect.objectContaining({
    method: 'POST',
    body: JSON.stringify({ size: 'L', color: 'white', priceCents: 1250, stock: 4 }),
  }));
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
});

it('shows an error when the variant already exists', async () => {
  stubFetch({ ok: false, status: 409 });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const user = userEvent.setup();
  render(<ProductList language="en" refreshKey={0} />);
  await user.type(await screen.findByLabelText('Coat new price (€)'), '10');
  await user.type(screen.getByLabelText('Coat new stock'), '1');
  await user.click(screen.getByRole('button', { name: 'Add variant to Coat' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
});

it('uploads a product image and reloads the list', async () => {
  const fetchMock = stubFetch();
  const user = userEvent.setup();
  render(<ProductList language="en" refreshKey={0} />);
  const file = new File(['png-bytes'], 'coat.png', { type: 'image/png' });
  await user.upload(await screen.findByLabelText('Coat image'), file);
  expect(fetchMock).toHaveBeenCalledWith('/api/admin/products/p1/image', expect.objectContaining({
    method: 'PUT',
    headers: { 'content-type': 'image/png' },
    body: file,
  }));
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
});

it('shows an error when the image upload is rejected', async () => {
  stubFetch({ ok: false, status: 400 });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const user = userEvent.setup();
  render(<ProductList language="en" refreshKey={0} />);
  await user.upload(await screen.findByLabelText('Coat image'), new File(['x'], 'coat.png', { type: 'image/png' }));
  expect(await screen.findByRole('alert')).toBeTruthy();
});
