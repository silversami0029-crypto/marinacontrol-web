export function reviewInvoiceVat(lines) {
  if (!Array.isArray(lines) || !lines.length || lines.length > 450) throw new Error('VAT lines are missing or invalid.');
  const totals = {version: 1, lines: [], source: 0, net: 0, tax: 0, total: 0};
  for (const line of lines) {
    const {id, description, amountMinor, basis, rateBasisPoints} = line;
    if (typeof id !== 'string' || !id || typeof description !== 'string' || !description.trim() ||
        !Number.isSafeInteger(amountMinor) || amountMinor <= 0 || amountMinor > 999999999 ||
        !['inclusive', 'exclusive'].includes(basis) || !Number.isInteger(rateBasisPoints) ||
        rateBasisPoints < 0 || rateBasisPoints > 10000) throw new Error('Review the VAT basis and rate for every charge.');
    const divisor = 10000 + rateBasisPoints;
    const net = basis === 'inclusive' ? Math.floor((amountMinor * 10000 + Math.floor(divisor / 2)) / divisor) : amountMinor;
    const tax = basis === 'inclusive' ? amountMinor - net : Math.floor((net * rateBasisPoints + 5000) / 10000);
    totals.lines.push({id, description, amountMinor, basis, rateBasisPoints, net, tax, total: net + tax});
    totals.source += amountMinor;
    totals.net += net;
    totals.tax += tax;
    totals.total += net + tax;
  }
  if (new Set(totals.lines.map(line => line.id)).size !== totals.lines.length) throw new Error('VAT charges must be unique.');
  return totals;
}

export function isSpanishVatMarina(marina) {
  return String(marina?.countryCode || marina?.country_code || '').trim().toUpperCase() === 'ES'
    && marina?.clientType !== 'yacht_operator';
}

