export function ступени(первая, сколько = 15) {
  const к = [1, 2.5, 5];
  return Array.from({ length: сколько }, (_, i) => первая * к[i % 3] * 10 ** Math.floor(i / 3));
}
export function уровень(значение, первая) {
  const с = ступени(первая);
  const v = Math.max(0, значение || 0);
  let n = 0;
  while (n < с.length && v >= с[n]) n++;
  const от = n ? с[n - 1] : 0, до = с[n] ?? с.at(-1);
  const доля = n === 0 ? v / до : n >= с.length ? 1 : Math.log(v / от) / Math.log(до / от);
  return { уровень: n, доля: Math.max(0, Math.min(1, доля)), следующая: до, от };
}
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const shiftDay = (day, n) => isoDay(Date.parse(day) + n * 864e5);
const monthStart = (d, n = 0) => isoDay(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1 + n, 1));
const weekStart = (d) => shiftDay(d, -((new Date(d).getUTCDay() + 6) % 7));
const spanDays = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5 + 1;
export function periodRange(today, key, custom) {
  const monday = weekStart(today), first = monthStart(today);
  switch (key) {
    case "week":
      return [monday, today];
    case "month":
      return [first, today];
    case "year":
      return [today.slice(0, 4) + "-01-01", today];
    case "prevWeek":
      return [shiftDay(monday, -7), shiftDay(monday, -1)];
    case "prevMonth":
      return [monthStart(today, -1), shiftDay(first, -1)];
    case "yesterday":
      return [shiftDay(today, -1), shiftDay(today, -1)];
    case "custom":
      return custom;
    default:
      return [shiftDay(today, 1 - Number(key)), today];
  }
}
export function previousRange([a, b], key) {
  const last = shiftDay(a, -1), n = spanDays(a, b);
  if (key === "month" || key === "prevMonth") {
    const first = monthStart(a, -1);
    return [first, shiftDay(b, 1) === monthStart(a, 1) ? last : shiftDay(first, Math.min(n, spanDays(first, last)) - 1)];
  }
  if (key === "week") return [shiftDay(a, -7), shiftDay(b, -7)];
  if (key === "year") {
    const year = String(Number(a.slice(0, 4)) - 1);
    const end = year + b.slice(4);
    return [year + "-01-01", isoDay(Date.parse(end)) === end ? end : year + "-02-28"];
  }
  return [shiftDay(a, -n), last];
}
export function periodStats({ stats, dates, rates, earnings }, range, key, usd) {
  const [a, b] = range.map((d) => dates.indexOf(d));
  if (a < 0 || b < a) throw new Error("Проверь даты периода");
  const previous = previousRange(range, key);
  const [pa, pb] = previous.map((d) => dates.indexOf(d));
  return stats.map((s) => {
    const dollars = s.деньги && usd, income = s.id === "доход";
    const periodTotal = income || s.id === "проекты";
    const k = dollars ? 100 : 1;
    const round = (v) => Number.isFinite(v) ? Math.round(v * k) / k : null;
    const convert = (v, i) => !Number.isFinite(v) ? null : !dollars ? v : rates?.[i] > 0 ? v / rates[i] : null;
    const cumulative = (start, end) => {
      let sum = 0;
      if (start < 0 || end < start) return [];
      return dates.slice(start, end + 1).map((_, j) => {
        const i = start + j;
        if (!income) {
          const base2 = s.values[start - 1];
          return Number.isFinite(base2) && Number.isFinite(s.values[i]) ? s.values[i] - base2 : null;
        }
        const v = convert(earnings?.[i], i);
        sum = v === null || sum === null ? null : sum + v;
        return round(sum);
      });
    };
    const series = periodTotal ? cumulative(a, b) : s.values.slice(a, b + 1).map((v, j) => round(convert(v, a + j)));
    const current = series.at(-1) ?? null;
    const base = periodTotal ? cumulative(pa, pb).at(-1) ?? null : round(convert(s.values[a - 1], a - 1));
    const delta = current === null || base === null ? null : round(current - base);
    const change = delta !== null && base > 0 ? delta * 100 / base : null;
    const raw = s.values[b], old = s.values[a - 1];
    const level = Number.isFinite(raw) ? уровень(raw, s.первая) : null;
    const gain = level && Number.isFinite(old) ? level.уровень - уровень(old, s.первая).уровень : null;
    const gap = level ? round(convert(Math.max(0, level.следующая - raw), b)) : null;
    return {
      id: s.id,
      имя: s.имя,
      куда: s.куда,
      деньги: s.деньги,
      ед: s.деньги ? dollars ? "$" : "₽" : s.ед,
      current,
      base,
      delta,
      change,
      level,
      gain,
      gap,
      series,
      income,
      periodTotal,
      previous: periodTotal ? previous : [shiftDay(range[0], -1)]
    };
  });
}
export function dualStats(model, range, key, usd) {
  const main = periodStats(model, range, key, usd);
  const other = periodStats({ ...model, stats: model.stats.filter((s) => s.деньги) }, range, key, !usd);
  return main.map((s) => s.деньги ? { ...s, other: other.find((x) => x.id === s.id) } : s);
}
export function totalLevel(stats) {
  const ready = stats.length > 0 && stats.every((s) => Number.isFinite(s.level?.уровень));
  return {
    level: ready ? stats.reduce((v, s) => v + s.level.уровень, 0) : null,
    gain: ready && stats.every((s) => Number.isFinite(s.gain)) ? stats.reduce((v, s) => v + s.gain, 0) : null,
    fraction: ready ? stats.reduce((v, s) => v + s.level.доля, 0) / stats.length : null
  };
}
