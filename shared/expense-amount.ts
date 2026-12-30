export function parseExpenseAmount(raw: string): number | null {
  const value = raw.trim();
  if (!/^\d+([.,]\d{1,2})?$/.test(value)) return null;
  return Number(value.replace(',', '.'));
}
