import { useState, type FormEvent } from 'react';
import { priceInCents } from '../pricing';

const translations = {
  en: {
    title: 'Create a product', nameEn: 'Name in English', nameEs: 'Name in Spanish',
    descriptionEn: 'Description in English', descriptionEs: 'Description in Spanish',
    category: 'Category', tops: 'Tops', bottoms: 'Bottoms', accessories: 'Accessories',
    size: 'Size', oneSize: 'One size', color: 'Color', black: 'Black', white: 'White', beige: 'Beige',
    price: 'Price (€)', stock: 'Stock', create: 'Create product', saving: 'Creating…',
    success: 'Product created', error: 'Could not create the product. Check the fields and try again.',
  },
  es: {
    title: 'Crear producto', nameEn: 'Nombre en inglés', nameEs: 'Nombre en español',
    descriptionEn: 'Descripción en inglés', descriptionEs: 'Descripción en español',
    category: 'Categoría', tops: 'Partes de arriba', bottoms: 'Pantalones', accessories: 'Accesorios',
    size: 'Talla', oneSize: 'Talla única', color: 'Color', black: 'Negro', white: 'Blanco', beige: 'Beige',
    price: 'Precio (€)', stock: 'Stock', create: 'Crear producto', saving: 'Creando…',
    success: 'Producto creado', error: 'No se pudo crear el producto. Comprueba los campos e inténtalo de nuevo.',
  },
};

export function ProductForm({ language, onCreated }: { language: 'en' | 'es'; onCreated?: () => void }) {
  const t = translations[language];
  const [status, setStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const field = (name: string) => String(data.get(name) ?? '').trim();
    const price = priceInCents(field('price'));
    const stockText = field('stock');
    if (!price || !/^\d+$/.test(stockText) || Number(stockText) > 2147483647) {
      setStatus('error');
      return;
    }

    setStatus('saving');
    try {
      const response = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: { en: field('nameEn'), es: field('nameEs') },
          description: { en: field('descriptionEn'), es: field('descriptionEs') },
          category: field('category'),
          variant: { size: field('size'), color: field('color'), priceCents: Number(price), stock: Number(stockText) },
        }),
      });
      if (!response.ok) throw new Error(`Product creation failed: ${response.status}`);
      form.reset();
      setStatus('success');
      onCreated?.();
    } catch (error) {
      console.error(error);
      setStatus('error');
    }
  }

  return <section>
    <h2>{t.title}</h2>
    <form onSubmit={createProduct}>
      <label>{t.nameEn}<input name="nameEn" maxLength={100} required /></label>
      <label>{t.nameEs}<input name="nameEs" maxLength={100} required /></label>
      <label>{t.descriptionEn}<textarea name="descriptionEn" maxLength={2000} required /></label>
      <label>{t.descriptionEs}<textarea name="descriptionEs" maxLength={2000} required /></label>
      <label>{t.category}<select name="category"><option value="tops">{t.tops}</option><option value="bottoms">{t.bottoms}</option><option value="accessories">{t.accessories}</option></select></label>
      <label>{t.size}<select name="size"><option value="M">M</option><option value="S">S</option><option value="L">L</option><option value="one-size">{t.oneSize}</option></select></label>
      <label>{t.color}<select name="color"><option value="black">{t.black}</option><option value="white">{t.white}</option><option value="beige">{t.beige}</option></select></label>
      <label>{t.price}<input name="price" inputMode="decimal" required /></label>
      <label>{t.stock}<input name="stock" type="number" min="0" max="2147483647" step="1" required /></label>
      {status === 'error' && <p role="alert">{t.error}</p>}
      {status === 'success' && <p role="status">{t.success}</p>}
      <button disabled={status === 'saving'} type="submit">{status === 'saving' ? t.saving : t.create}</button>
    </form>
  </section>;
}
