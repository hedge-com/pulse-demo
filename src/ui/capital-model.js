export const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const complete = (xs) => xs.length && xs.every(Number.isFinite) ? sum(xs) : null;
export function buckets(fin, balances) {
  const groups = fin.корзины.map((k) => ({
    ...k,
    value: balances[k.id] ?? 0,
    accounts: fin.счета.filter((a) => a.корзина === k.id)
  }));
  const assets = groups.filter((g) => !g.вне && g.value > 0).sort((a, b) => b.value - a.value);
  const total = sum(assets.map((g) => g.value));
  const slices = assets.slice(0, 2);
  if (assets.length > 2) slices.push({ имя: "Прочее", value: sum(assets.slice(2).map((g) => g.value)) });
  return { groups, total, slices };
}
export function snapshot(fin, panel, [from, to]) {
  const history = fin.история;
  const i = history.findIndex((x) => x.д === from), j = history.findIndex((x) => x.д === to);
  if (i < 1 || j < i) return null;
  const points = history.slice(i - 1, j + 1);
  if (points.length !== 2 + (Date.parse(to) - Date.parse(from)) / 864e5) return null;
  const dates = points.map((p) => p.д), days = dates.slice(1);
  const index = new Map((panel?.dates || []).map((d, i2) => [d, i2]));
  const rates = dates.map((d) => panel?.rates?.[index.get(d)] ?? (d === fin.сегодня ? fin.капитал.курсUSD : null));
  const fx = new Map(dates.map((d, i2) => [d, rates[i2]]));
  const cash = points.map((p, i2) => {
    const exact = fin.разбор?.[p.д]?.всего;
    const rub = exact ?? (p.д === fin.сегодня ? fin.капитал.всего : p.в);
    return [rub, rates[i2] > 0 ? rub / rates[i2] : null];
  });
  const delta = cash[0].map((n, k) => Number.isFinite(n) && Number.isFinite(cash.at(-1)[k]) ? cash.at(-1)[k] - n : null);
  const net = days.map((d) => panel?.earnings?.[index.get(d)]);
  const earnings = [complete(net), complete(net.map((n, k) => Number.isFinite(n) && rates[k + 1] > 0 ? n / rates[k + 1] : null))];
  return { days, dates, fx, cash, delta, earnings, end: points.at(-1), start: points[0] };
}
export function expenses(ops, s) {
  if (!Array.isArray(ops) || ops.length >= 300 && ops.at(-1).день >= s.days[0]) return null;
  const total = [0, 0];
  for (const o of ops) {
    if (o.день < s.days[0] || o.день > s.days.at(-1) || o.вид !== "расход") continue;
    const rate = s.fx.get(o.день);
    if (!(rate > 0) || !["USD", "RUB"].includes(o.валютаРасхода)) return null;
    const rub = o.расход * (o.валютаРасхода === "RUB" ? 1 : rate);
    total[0] -= rub;
    total[1] -= rub / rate;
  }
  return total;
}
export function breakdown(days, s) {
  const out = { spent: [0, 0], refund: [0, 0], start: [0, 0], adjust: [0, 0], moves: [0, 0], outside: [0, 0], archive: [0, 0], source: [0, 0], fx: [0, 0] };
  for (const [i, date] of s.days.entries()) {
    const d = days?.[date], rate = s.fx.get(date), previous = s.fx.get(s.dates[i]);
    if (!d || !(rate > 0 && previous > 0)) return null;
    const values = { spent: -d.расход, refund: d.возврат, start: d.началоУчёта, adjust: d.корректировки, moves: d.переводы, outside: d.вне, archive: d.архив, source: d.сменаИсточника, fx: d.переоценка };
    for (const [key, value] of Object.entries(values)) {
      if (!Number.isFinite(value)) return null;
      out[key][0] += value;
      out[key][1] += value / rate;
    }
    const base = s.cash[i][0];
    out.fx[1] += base / rate - base / previous;
  }
  out.fx[1] = Math.abs(out.fx[1]) < 1e-9 ? 0 : out.fx[1];
  return out;
}
