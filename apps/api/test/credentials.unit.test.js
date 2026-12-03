const { verifyCredentials } = require('../dist/admin-credentials');

test('accepts the configured administrator credentials', () => {
  expect(verifyCredentials({ username: 'admin', password: 'a-valid-password' }, 'admin', 'a-valid-password')).toBe(true);
});

test('rejects invalid or malformed credentials', () => {
  for (const input of [
    { username: 'admin', password: 'incorrect' },
    { username: 'other', password: 'a-valid-password' },
    { username: ['admin'], password: 'a-valid-password' },
    null,
  ]) {
    expect(verifyCredentials(input, 'admin', 'a-valid-password')).toBe(false);
  }
});
