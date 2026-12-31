import { nextDate, открытые, timeTable } from "./day.js";
const DAY = 864e5;
const mean = (xs) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const number = (n) => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
const stamp = (d) => d.split("-").reverse().join(".");
const moscow = (t) => new Date(t + 108e5).toISOString();
const signed = (n) => (n > 0 ? "+" : "") + number(n);
export function weekly(history, end, goal) {
  const byDate = new Map(history.map((d) => [d.key, d]));
  const groups = Array.from({ length: 4 }, (_, i) => Array.from({ length: 7 }, (_2, j) => byDate.get(nextDate(end, -7 * i - j))).filter(Boolean));
  const metrics = [
    ["weight", "Вес", "кг", (d) => d.weight],
    ["sleep", "Сон", "ч", (d) => d.sleep && !d.preliminary ? d.sleep / 3600 : null],
    ["steps", "Шаги", "", (d) => d.steps],
    ["kcal", "Записано за день", "ккал", (d) => d.meal?.ккал],
    ["protein", "Белок", "г", (d) => d.meal?.белок],
    ["active", "Активность", "мин", (d) => d.activeMin]
  ].map(([key, label, unit, get]) => {
    const weeks2 = groups.map((g) => g.map(get).filter(Number.isFinite));
    const values2 = weeks2.map(mean), [value, prev] = values2;
    const counts2 = weeks2.map((g) => g.length);
    const diff = counts2[0] >= 3 && counts2[1] >= 3 ? Math.round((value - prev) * 1e6) / 1e6 : null;
    return { key, label, unit, value, prev, diff, counts: counts2, values: values2 };
  });
  const { counts, values } = metrics[0];
  const latest = groups[0].find((x) => Number.isFinite(x.weight));
  let reason = "", weeks = null, eta = null;
  if (!goal) reason = "Цель не задана";
  else if (latest?.weight <= goal) reason = "Цель достигнута";
  else if (counts.some((n) => n < 3)) reason = "Для прогноза нужны минимум три замера в каждой из четырёх недель";
  else if (latest.key < nextDate(end, -2)) reason = "Нужен свежий замер";
  else {
    const rate = (values[3] - values[0]) / 3;
    if (rate < 0.1 || values[0] >= values[1] || values[1] >= values[2]) reason = "Устойчивого снижения пока нет";
    else {
      const n = Math.ceil((values[0] - goal) / rate);
      if (n > 52 || n < 1) reason = "Срок пока нельзя оценить по среднему весу";
      else {
        weeks = n;
        eta = nextDate(end, 7 * n);
      }
    }
  }
  const forecast = eta ? "Ориентир при том же темпе · " + stamp(eta) + " (≈ " + weeks + " нед.)" : reason;
  const lines = metrics.map((m) => m.label + " · " + (m.value == null ? "нет данных" : number(m.key === "steps" ? Math.round(m.value) : m.value) + (m.unit ? " " + m.unit : "") + (m.diff == null ? "" : " (" + signed(m.diff) + ")") + " · " + m.counts[0] + "/7 дн."));
  return { metrics, weeks, eta, forecast, lines, from: nextDate(end, -6), end };
}
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const clock = (m) => [Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, "0")).join(":");
export function taskReview(tasks, phone, now = Date.now()) {
  const { date } = tasks, local = moscow(now), time = local.slice(11, 16);
  const fresh = (t) => Number.isFinite(t) && t <= now + 3e5 && now - t < DAY;
  const { events, reminders } = phone || {};
  const window = events?.window;
  const calendar = fresh(reminders?.at) && fresh(events?.at) && (!window || date >= window.from.slice(0, 10) && date < window.until.slice(0, 10));
  const links = new Map((reminders?.items || []).filter((x) => x.taskId).map((x) => [x.taskId, x]));
  const rows = timeTable(tasks, reminders?.items, calendar ? events : null, date);
  const busy = [], meetings = [];
  let uncertain = false;
  for (const { item: x, group } of rows) {
    if (group === "event" && x.allDay) continue;
    if (!x.time && group !== "event") continue;
    if (group === "event" && (!x.end || !x.time)) {
      uncertain = true;
      continue;
    }
    const start = x.date < date ? 0 : minutes(x.time);
    if (group === "event") {
      const end = x.end.slice(0, 10) > date ? 1440 : minutes(x.end.slice(11, 16));
      if (!Number.isFinite(start + end) || end <= start) {
        uncertain = true;
        continue;
      }
      meetings.push([start, end]);
      busy.push([start, end]);
    } else busy.push([start, start + 30]);
  }
  const open = открытые(tasks, reminders?.items);
  const items = open.filter(({ item: x }) => !x.date || x.date <= date).map(({ item: x, group }) => {
    const remote = links.get(x.id);
    const sync = group === "phone" ? "" : !fresh(reminders?.at) ? "" : !remote ? "" : remote.conflict || remote.done || remote.title !== x.title || (remote.date || "") !== (x.date || "") || (remote.time || "") !== (x.time || "") && !(remote.time === "00:00" && !x.time) ? "Версии различаются" : "";
    const overdue = Boolean(x.date && (x.date < date || x.time && x.time < time));
    const clash = Boolean(x.date === date && x.time && meetings.some(([s, e]) => minutes(x.time) >= s && minutes(x.time) < e));
    const rank = sync === "Версии различаются" ? 0 : overdue ? 1 : clash ? 2 : x.time ? 3 : x.date ? 4 : 5;
    return { id: group === "phone" ? null : x.id, title: x.title, date: x.date, time: x.time, overdue, clash, sync, rank, slot: null };
  }).sort((a, b) => a.rank - b.rank);
  if (calendar && !uncertain && local.slice(0, 10) === date) {
    let start = Math.max(9 * 60, Math.ceil((minutes(time) + 1) / 30) * 30);
    for (const x of items.slice(0, 3)) {
      if (!x.id || x.rank === 0 || x.rank === 3) continue;
      while (start < 21 * 60 && busy.some(([s, e]) => start < e && start + 30 > s)) start += 30;
      if (start < 21 * 60) {
        x.slot = clock(start);
        start += 30;
      }
    }
  }
  const done = tasks.done.filter((x) => moscow(x.completed).startsWith(date)).length;
  return { items, done, calendar: calendar && !uncertain, overdue: items.filter((x) => x.overdue).length, clashes: items.filter((x) => x.clash).length };
}
export function planLines(plan) {
  const lines = [
    "Выполнено сегодня · " + plan.done + "   Просрочено · " + plan.overdue,
    plan.calendar ? "Пересечения с календарём · " + plan.clashes : "Календарь неполный или устарел. Время не предлагаю."
  ];
  if (!plan.items.length) lines.push("На сегодня открытых дел нет");
  for (const x of plan.items.slice(0, 10)) {
    const status = x.clash ? "Совпадает со встречей" : x.overdue ? "Срок прошёл" : x.date ? x.time || "Сегодня" : "Без срока";
    lines.push((x.id ? "№" + x.id + " · " : "") + x.title.replace(/\s+/g, " ").slice(0, 105) + "\n" + status + " · " + x.sync + (x.slot ? " · можно в " + x.slot + " МСК" : ""));
  }
  if (plan.items.length > 10) lines.push("Ещё " + (plan.items.length - 10) + " в плане");
  return lines;
}
export function suggestion(tasks, phone, day, today, now = Date.now()) {
  const plan = tasks?.date === today && tasks.done ? taskReview(tasks, phone, now) : null;
  const first = plan?.items[0];
  const task = (text) => ({ text, href: "#/tasks" });
  if (first?.rank === 0) return task("Проверь «" + first.title + "».");
  if (day?.датаВеса && day.датаВеса <= nextDate(today, -2))
    return { href: "#/health", text: "Последний вес за " + stamp(day.датаВеса) + ". Если взвешивался позже, проверь историю замеров." };
  if (first?.clash || first?.overdue) {
    const reason = first.clash ? "Совпадает со встречей" : "Срок прошёл";
    return task(reason + " · «" + first.title + "». " + (first.slot ? "В плане есть 30 минут в " + first.slot + " МСК." : "Проверь срок в плане."));
  }
  if (first?.slot) return task("Для «" + first.title + "» есть 30 минут в " + first.slot + " МСК.");
  return null;
}
