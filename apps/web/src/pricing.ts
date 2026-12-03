export function priceInCents(value: string): string | undefined {
  if (!value) return undefined;
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value)) return '';
  const [whole, fraction = ''] = value.replace(',', '.').split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents <= 2147483647 ? String(cents) : '';
}
