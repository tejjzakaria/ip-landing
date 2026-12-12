// Moroccan phone helpers. Every number is stored in one format (0XXXXXXXXX)
// so "06 12 34 56 78", "+212612345678" and "00212612345678" count as the same customer.

export function normalizeMoroccanPhone(raw: unknown): string | null {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (d.startsWith('00212')) d = d.slice(5);
  else if (d.startsWith('212')) d = d.slice(3);
  if (d.length === 9 && /^[5-7]/.test(d)) d = '0' + d;
  return /^0[5-7]\d{8}$/.test(d) ? d : null;
}

// Obvious junk such as 0600000000 or 0612345678.
export function isJunkPhone(phone: string): boolean {
  const rest = phone.slice(2);
  if (/^(\d)\1+$/.test(rest)) return true;
  return ['12345678', '23456789', '87654321', '98765432'].includes(rest);
}
