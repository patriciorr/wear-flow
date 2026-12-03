import { describe, expect, it } from 'vitest';
import { priceInCents } from '../src/pricing';

describe('price filters', () => {
  it('converts euro input into exact cents', () => {
    expect(priceInCents('25,99')).toBe('2599');
    expect(priceInCents('2.5')).toBe('250');
    expect(priceInCents('')).toBeUndefined();
  });

  it('rejects invalid prices', () => {
    for (const value of ['-1', '1.234', 'abc', '21474836.48']) {
      expect(priceInCents(value)).toBe('');
    }
  });
});
