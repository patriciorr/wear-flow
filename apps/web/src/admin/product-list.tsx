import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { priceInCents } from '../pricing';

type Variant = { id: string; size: string; color: string; priceCents: number; stock: number };
type Product = { id: string; imageUrl?: string | null; name: { en: string; es: string }; variants: Variant[] };

const translations = {
  en: {
    title: 'Products', price: 'price (€)', stock: 'stock', save: 'Save', remove: 'Delete',
    confirmDelete: 'Delete this product from the store?', saved: 'Variant saved',
    error: 'Could not complete the request. Try again.', empty: 'No products yet.',
    size: 'size', color: 'color', newVariant: 'new', oneSize: 'One size', black: 'Black', white: 'White', beige: 'Beige',
    addVariant: 'Add variant to', variantAdded: 'Variant added', image: 'image', imageSaved: 'Image saved',
  },
  es: {
    title: 'Productos', price: 'precio (€)', stock: 'stock', save: 'Guardar', remove: 'Eliminar',
    confirmDelete: '¿Eliminar este producto de la tienda?', saved: 'Variante guardada',
    error: 'No se pudo completar la solicitud. Inténtalo de nuevo.', empty: 'Aún no hay productos.',
    size: 'talla', color: 'color', newVariant: 'nueva', oneSize: 'Talla única', black: 'Negro', white: 'Blanco', beige: 'Beige',
    addVariant: 'Añadir variante a', variantAdded: 'Variante añadida', image: 'imagen', imageSaved: 'Imagen guardada',
  },
};

type Text = (typeof translations)['en'];

function VariantRow({ product, variant, label, t, onResult }: {
  product: Product; variant: Variant; label: string; t: Text; onResult: (ok: boolean) => void;
}) {
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const price = priceInCents(String(data.get('price') ?? '').trim());
    const stock = String(data.get('stock') ?? '').trim();
    if (!price || !/^\d+$/.test(stock) || Number(stock) > 2147483647) return onResult(false);
    try {
      const response = await fetch(`/api/admin/products/${product.id}/variants/${variant.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ priceCents: Number(price), stock: Number(stock) }),
      });
      if (!response.ok) throw new Error(`Variant update failed: ${response.status}`);
      onResult(true);
    } catch (error) {
      console.error(error);
      onResult(false);
    }
  }

  return <form onSubmit={save}>
    <span>{variant.size} / {variant.color}</span>
    <input aria-label={`${label} ${t.price}`} name="price" inputMode="decimal" defaultValue={(variant.priceCents / 100).toFixed(2)} />
    <input aria-label={`${label} ${t.stock}`} name="stock" type="number" min="0" step="1" defaultValue={variant.stock} />
    <button type="submit" aria-label={`${t.save} ${label}`}>{t.save}</button>
  </form>;
}

function ImageUpload({ product, name, t, onResult }: {
  product: Product; name: string; t: Text; onResult: (ok: boolean) => void;
}) {
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const response = await fetch(`/api/admin/products/${product.id}/image`, {
        method: 'PUT',
        headers: { 'content-type': file.type },
        body: file,
      });
      if (!response.ok) throw new Error(`Image upload failed: ${response.status}`);
      onResult(true);
    } catch (error) {
      console.error(error);
      onResult(false);
    } finally {
      input.value = '';
    }
  }

  return <label>
    {product.imageUrl && <img src={product.imageUrl} alt="" width={64} />}
    <input aria-label={`${name} ${t.image}`} type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} />
  </label>;
}

function NewVariantForm({ product, name, t, onResult }: {
  product: Product; name: string; t: Text; onResult: (ok: boolean) => void;
}) {
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const field = (key: string) => String(data.get(key) ?? '').trim();
    const price = priceInCents(field('price'));
    const stock = field('stock');
    if (!price || !/^\d+$/.test(stock) || Number(stock) > 2147483647) return onResult(false);
    try {
      const response = await fetch(`/api/admin/products/${product.id}/variants`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ size: field('size'), color: field('color'), priceCents: Number(price), stock: Number(stock) }),
      });
      if (!response.ok) throw new Error(`Variant creation failed: ${response.status}`);
      form.reset();
      onResult(true);
    } catch (error) {
      console.error(error);
      onResult(false);
    }
  }

  return <form onSubmit={add}>
    <select aria-label={`${name} ${t.newVariant} ${t.size}`} name="size">
      <option value="M">M</option><option value="S">S</option><option value="L">L</option>
      <option value="one-size">{t.oneSize}</option>
    </select>
    <select aria-label={`${name} ${t.newVariant} ${t.color}`} name="color">
      <option value="black">{t.black}</option><option value="white">{t.white}</option><option value="beige">{t.beige}</option>
    </select>
    <input aria-label={`${name} ${t.newVariant} ${t.price}`} name="price" inputMode="decimal" />
    <input aria-label={`${name} ${t.newVariant} ${t.stock}`} name="stock" type="number" min="0" step="1" />
    <button type="submit" aria-label={`${t.addVariant} ${name}`}>+</button>
  </form>;
}

export function ProductList({ language, refreshKey }: { language: 'en' | 'es'; refreshKey: number }) {
  const t = translations[language];
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<'idle' | 'saved' | 'added' | 'image' | 'error'>('idle');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/products', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Product list failed: ${response.status}`);
        setProducts(await response.json());
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error(error);
          setStatus('error');
        }
      });
    return () => controller.abort();
  }, [refreshKey, reload]);

  async function remove(product: Product) {
    if (!confirm(t.confirmDelete)) return;
    try {
      const response = await fetch(`/api/admin/products/${product.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(`Product deletion failed: ${response.status}`);
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setStatus('idle');
    } catch (error) {
      console.error(error);
      setStatus('error');
    }
  }

  return <section>
    <h2>{t.title}</h2>
    {status === 'error' && <p role="alert">{t.error}</p>}
    {status === 'saved' && <p role="status">{t.saved}</p>}
    {status === 'image' && <p role="status">{t.imageSaved}</p>}
    {status === 'added' && <p role="status">{t.variantAdded}</p>}
    {products.length === 0 && <p>{t.empty}</p>}
    {products.map((product) => {
      const name = product.name[language];
      return <article key={product.id}>
        <h3>{name}</h3>
        <ImageUpload product={product} name={name} t={t}
          onResult={(ok) => { setStatus(ok ? 'image' : 'error'); if (ok) setReload((key) => key + 1); }} />
        {product.variants.map((variant) =>
          <VariantRow key={variant.id} product={product} variant={variant} t={t}
            label={`${name} ${variant.size} ${variant.color}`}
            onResult={(ok) => setStatus(ok ? 'saved' : 'error')} />)}
        <NewVariantForm product={product} name={name} t={t}
          onResult={(ok) => { setStatus(ok ? 'added' : 'error'); if (ok) setReload((key) => key + 1); }} />
        <button type="button" aria-label={`${t.remove} ${name}`} onClick={() => remove(product)}>{t.remove}</button>
      </article>;
    })}
  </section>;
}
