import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Admin } from './admin';
import { priceInCents } from './pricing';
import './style.css';

type Language = 'en' | 'es';
type Product = {
  id: string;
  name: Record<Language, string>;
  description: Record<Language, string>;
  category: string;
  imageUrl: string | null;
  variants: { id: string; size: string; color: string; priceCents: number; stock: number }[];
};

const translations = {
  en: {
    heading: 'Everyday essentials, made to last.',
    intro: 'Discover the WearFlow collection.',
    search: 'Search', category: 'Category', size: 'Size', color: 'Color',
    minPrice: 'Minimum price (€)', maxPrice: 'Maximum price (€)', all: 'All',
    tops: 'Tops', bottoms: 'Bottoms', accessories: 'Accessories',
    black: 'Black', white: 'White', beige: 'Beige', 'one-size': 'One size',
    loading: 'Loading products…', empty: 'No products match your filters.',
    error: 'Could not load products. Please try again.', retry: 'Try again',
    from: 'From', inStock: 'in stock', outOfStock: 'Out of stock',
    language: 'Language', admin: 'Admin', invalidPrice: 'Enter valid prices with up to two decimal places.',
  },
  es: {
    heading: 'Prendas esenciales para cada día.',
    intro: 'Descubre la colección WearFlow.',
    search: 'Buscar', category: 'Categoría', size: 'Talla', color: 'Color',
    minPrice: 'Precio mínimo (€)', maxPrice: 'Precio máximo (€)', all: 'Todas',
    tops: 'Partes de arriba', bottoms: 'Pantalones', accessories: 'Accesorios',
    black: 'Negro', white: 'Blanco', beige: 'Beige', 'one-size': 'Talla única',
    loading: 'Cargando productos…', empty: 'Ningún producto coincide con los filtros.',
    error: 'No se pudieron cargar los productos. Inténtalo de nuevo.', retry: 'Reintentar',
    from: 'Desde', inStock: 'disponibles', outOfStock: 'Agotado',
    language: 'Idioma', admin: 'Administración', invalidPrice: 'Introduce precios válidos con hasta dos decimales.',
  },
} as const;

function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('wearflow-language');
    return saved === 'en' || saved === 'es' ? saved : navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
  });
  const [filters, setFilters] = useState({ search: '', category: '', size: '', color: '', minPrice: '', maxPrice: '' });
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  const t = translations[language];
  const minPrice = priceInCents(filters.minPrice);
  const maxPrice = priceInCents(filters.maxPrice);
  const invalidPrice = minPrice === '' || maxPrice === '' ||
    (minPrice !== undefined && maxPrice !== undefined && Number(minPrice) > Number(maxPrice));

  useEffect(() => {
    document.documentElement.lang = language;
    localStorage.setItem('wearflow-language', language);
  }, [language]);

  useEffect(() => {
    if (invalidPrice) return;
    const controller = new AbortController();
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (key !== 'minPrice' && key !== 'maxPrice' && value) params.set(key, value);
    }
    if (minPrice !== undefined) params.set('minPrice', minPrice);
    if (maxPrice !== undefined) params.set('maxPrice', maxPrice);
    setStatus('loading');
    fetch(`/api/products?${params}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`);
        return response.json() as Promise<Product[]>;
      })
      .then((data) => { setProducts(data); setStatus('ready'); })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error(error);
          setStatus('error');
        }
      });
    return () => controller.abort();
  }, [filters, invalidPrice, minPrice, maxPrice, retry]);

  function updateFilter(key: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function colorName(color: string) {
    return color === 'black' || color === 'white' || color === 'beige' ? t[color] : color;
  }

  return (
    <main>
      <header>
        <p className="brand">WearFlow</p>
        <a href="/admin">{t.admin}</a>
        <label>{t.language}
          <select value={language} onChange={(event) => setLanguage(event.target.value === 'es' ? 'es' : 'en')}>
            <option value="es">Español</option><option value="en">English</option>
          </select>
        </label>
      </header>
      <section className="hero"><h1>{t.heading}</h1><p>{t.intro}</p></section>
      <section className="filters" aria-label={t.search}>
        <label>{t.search}<input value={filters.search} onChange={(event) => updateFilter('search', event.target.value)} /></label>
        <label>{t.category}<select value={filters.category} onChange={(event) => updateFilter('category', event.target.value)}>
          <option value="">{t.all}</option><option value="tops">{t.tops}</option><option value="bottoms">{t.bottoms}</option><option value="accessories">{t.accessories}</option>
        </select></label>
        <label>{t.size}<select value={filters.size} onChange={(event) => updateFilter('size', event.target.value)}>
          <option value="">{t.all}</option><option>S</option><option>M</option><option>L</option><option value="one-size">{t['one-size']}</option>
        </select></label>
        <label>{t.color}<select value={filters.color} onChange={(event) => updateFilter('color', event.target.value)}>
          <option value="">{t.all}</option><option value="black">{t.black}</option><option value="white">{t.white}</option><option value="beige">{t.beige}</option>
        </select></label>
        <label>{t.minPrice}<input inputMode="decimal" value={filters.minPrice} onChange={(event) => updateFilter('minPrice', event.target.value)} /></label>
        <label>{t.maxPrice}<input inputMode="decimal" value={filters.maxPrice} onChange={(event) => updateFilter('maxPrice', event.target.value)} /></label>
      </section>
      {invalidPrice ? <p role="alert">{t.invalidPrice}</p> : status === 'loading' ? <p>{t.loading}</p> :
        status === 'error' ? <p role="alert">{t.error} <button onClick={() => setRetry((value) => value + 1)}>{t.retry}</button></p> :
        products.length === 0 ? <p>{t.empty}</p> :
        <section className="products" aria-label={t.intro}>
          {products.map((product) => (
            <article key={product.id}>
              {product.imageUrl ?
                <img className="product-image" src={product.imageUrl} alt={product.name[language]} loading="lazy" /> :
                <div className="product-placeholder" aria-hidden="true">{product.name[language].charAt(0)}</div>}
              <h2>{product.name[language]}</h2><p>{product.description[language]}</p>
              <p>{t.from} {new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' }).format(Math.min(...product.variants.map((variant) => variant.priceCents)) / 100)}</p>
              <ul>{product.variants.map((variant) => <li key={variant.id}>{variant.size === 'one-size' ? t['one-size'] : variant.size} · {colorName(variant.color)} · {new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' }).format(variant.priceCents / 100)} · {variant.stock > 0 ? `${variant.stock} ${t.inStock}` : t.outOfStock}</li>)}</ul>
            </article>
          ))}
        </section>}
    </main>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');
createRoot(root).render(<StrictMode>{location.pathname === '/admin' ? <Admin /> : <App />}</StrictMode>);
