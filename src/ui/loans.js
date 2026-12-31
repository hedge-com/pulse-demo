export function schedule(balance, rate, payment, first) {
  if (![balance, rate, payment].every(Number.isFinite) || balance <= 0 || rate < 0 || payment <= 0 || !/^\d{4}-(0[1-9]|1[012])$/.test(first)) return null;
  const date = /* @__PURE__ */ new Date(first + "-01T00:00Z");
  const rows = [];
  let debt = Math.round(balance * 100);
  while (debt > 0 && rows.length < 600) {
    const interest = Math.round(debt * rate / 1200);
    const paid = Math.min(debt + interest, Math.round(payment * 100));
    if (paid <= interest) return null;
    debt += interest - paid;
    rows.push({ month: date.toISOString().slice(0, 7), interest: interest / 100, payment: paid / 100, left: debt / 100 });
    date.setUTCMonth(date.getUTCMonth() + 1);
  }
  return debt || !rows.length ? null : rows;
}
export function reserve(balance, cost, months, amount) {
  if (![balance, cost, months, amount].every(Number.isFinite) || cost <= 0 || months <= 0 || amount <= 0) return null;
  const target = cost * months;
  const gap = Math.max(0, target - balance);
  return { target, gap, months: Math.ceil(gap / amount) };
}
