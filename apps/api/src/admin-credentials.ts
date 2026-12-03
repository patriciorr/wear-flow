import { createHash, timingSafeEqual } from 'node:crypto';

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

export function verifyCredentials(input: unknown, username: string, password: string): boolean {
  if (typeof input !== 'object' || input === null || !('username' in input) || !('password' in input) ||
      typeof input.username !== 'string' || typeof input.password !== 'string' ||
      input.username.length > 256 || input.password.length > 256) return false;
  const usernameMatches = timingSafeEqual(digest(input.username), digest(username));
  const passwordMatches = timingSafeEqual(digest(input.password), digest(password));
  return usernameMatches && passwordMatches;
}
