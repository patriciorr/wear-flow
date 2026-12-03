const baseUrl = process.env.TEST_API_URL ?? 'http://localhost:8080/api';

test('an anonymous visitor cannot access the administrator session', async () => {
  const response = await fetch(`${baseUrl}/admin/session`);
  expect(response.status).toBe(401);
});

test('an administrator can sign in and access their session', async () => {
  const response = await fetch(`${baseUrl}/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test-admin', password: 'test-password-123' }),
  });
  expect(response.status).toBe(200);
  const cookie = response.headers.get('set-cookie');
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=Strict/i);
  const session = await fetch(`${baseUrl}/admin/session`, {
    headers: { cookie: cookie.split(';')[0] },
  });
  expect(session.status).toBe(200);
  expect(await session.json()).toEqual({ username: 'test-admin' });
});

test('incorrect credentials are rejected without issuing a session', async () => {
  const response = await fetch(`${baseUrl}/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test-admin', password: 'wrong-password' }),
  });
  expect(response.status).toBe(401);
  expect(response.headers.get('set-cookie')).toBeNull();
});

test('login rejects browser form submissions that bypass the JSON-only boundary', async () => {
  const response = await fetch(`${baseUrl}/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'username=test-admin&password=test-password-123',
  });
  expect(response.status).toBe(415);
  expect(response.headers.get('set-cookie')).toBeNull();
});

test('signing out invalidates the session even if its old cookie is reused', async () => {
  const login = await fetch(`${baseUrl}/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'test-admin', password: 'test-password-123' }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const logout = await fetch(`${baseUrl}/admin/logout`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: '{}',
  });
  expect(logout.status).toBe(204);
  const session = await fetch(`${baseUrl}/admin/session`, { headers: { cookie } });
  expect(session.status).toBe(401);
});
