import { useEffect, useState, type FormEvent } from 'react';
import { ProductForm } from './admin/product-form';
import { ProductList } from './admin/product-list';

const words = {
  en: {
    title: 'Administrator sign in', username: 'Username', password: 'Password',
    signIn: 'Sign in', signOut: 'Sign out', loading: 'Checking session…',
    signedIn: 'Signed in as', error: 'Unable to complete the request. Check your credentials and try again.',
    back: 'Back to store',
  },
  es: {
    title: 'Acceso de administración', username: 'Usuario', password: 'Contraseña',
    signIn: 'Iniciar sesión', signOut: 'Cerrar sesión', loading: 'Comprobando sesión…',
    signedIn: 'Sesión iniciada como', error: 'No se pudo completar la solicitud. Comprueba los datos e inténtalo de nuevo.',
    back: 'Volver a la tienda',
  },
};

export function Admin() {
  const savedLanguage = localStorage.getItem('wearflow-language');
  const language = savedLanguage === 'es' || (savedLanguage !== 'en' && navigator.language.toLowerCase().startsWith('es')) ? 'es' : 'en';
  const t = words[language];
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [session, setSession] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    document.documentElement.lang = language;
    const controller = new AbortController();
    fetch('/api/admin/session', { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) return;
        if (!response.ok) throw new Error(`Session request failed: ${response.status}`);
        const data: { username: string } = await response.json();
        setSession(data.username);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          console.error(cause);
          setError(true);
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [language]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(false);
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) throw new Error(`Login failed: ${response.status}`);
      const data: { username: string } = await response.json();
      setPassword('');
      setSession(data.username);
    } catch (cause) {
      console.error(cause);
      setError(true);
    }
  }

  async function signOut() {
    setError(false);
    try {
      const response = await fetch('/api/admin/logout', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
      });
      if (!response.ok) throw new Error(`Logout failed: ${response.status}`);
      setSession(null);
    } catch (cause) {
      console.error(cause);
      setError(true);
    }
  }

  return <main>
    <header><p className="brand">WearFlow</p><a href="/">{t.back}</a></header>
    <section className="admin">
      <h1>{t.title}</h1>
      {error && <p role="alert">{t.error}</p>}
      {loading ? <p>{t.loading}</p> : session ?
        <><p>{t.signedIn} {session}</p><button onClick={signOut}>{t.signOut}</button><ProductForm language={language} onCreated={() => setRefreshKey((key) => key + 1)} /><ProductList language={language} refreshKey={refreshKey} /></> :
        <form onSubmit={signIn}>
          <label>{t.username}<input autoComplete="username" required value={username} onChange={(event) => { setUsername(event.target.value); setError(false); }} /></label>
          <label>{t.password}<input type="password" autoComplete="current-password" required value={password} onChange={(event) => { setPassword(event.target.value); setError(false); }} /></label>
          <button type="submit">{t.signIn}</button>
        </form>}
    </section>
  </main>;
}
