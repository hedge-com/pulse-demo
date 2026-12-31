export function открытые(tasks, phone) {
  const items = ["late", "today", "undated", "later"].flatMap((group) => (tasks?.[group] || []).map((item) => ({ item, group })));
  const ids = /* @__PURE__ */ new Set([...items.map((x) => x.item.id), ...(tasks?.done || []).map((x) => x.id)]);
  for (const item of phone || []) {
    if (!item.done && !ids.has(item.taskId)) items.push({ item, group: "phone" });
  }
  return items.sort((a, b) => (a.item.date || "9999").localeCompare(b.item.date || "9999") || (a.item.time || "").localeCompare(b.item.time || ""));
}
export function список(rows, render, limit = 5) {
  const more = rows.length - limit;
  return rows.slice(0, limit).map(render).join("") + (more > 0 ? `<details><summary class="task-all">Ещё ${more}</summary>${rows.slice(limit).map(render).join("")}</details>` : "");
}
export const nextDate = (key, n = 1) => new Date(Date.parse(key) + n * 864e5).toISOString().slice(0, 10);
export function blockOrder(prefs) {
  const defaults = ["agenda", "chart", "rings", "favorites"];
  if (prefs.first) defaults.unshift(defaults.splice(1, 1)[0]);
  const saved = Array.isArray(prefs.order) ? prefs.order : [];
  return [.../* @__PURE__ */ new Set([...saved.filter((k) => defaults.includes(k)), ...defaults])];
}
export function timeTable(tasks, phone, events, day) {
  const entries = открытые(tasks, phone).filter((x) => x.item.date === day);
  for (const item of events?.items || []) {
    if (item.date === day || item.date < day && item.end > (item.allDay ? day : day + "T00:00"))
      entries.push({ item, group: "event" });
  }
  const time = ({ item: x, group }) => group === "event" && (x.allDay || x.date < day) ? "00:00" : x.time || "24:00";
  return entries.sort((a, b) => time(a).localeCompare(time(b)));
}
export function upcoming(rows, day, now) {
  const live = rows.filter(({ group, item: x }) => group === "event" && !x.allDay && x.end > day + "T" + now && (x.date < day || x.time <= now));
  const timed = rows.filter(({ item: x }) => x.date === day && !x.allDay && x.time && x.time >= now);
  return live[0] || timed[0] || rows.find((x) => x.group !== "event") || rows.find((x) => x.item.allDay);
}
export function moveTask(item, today) {
  const { id, title, time, repeat, date } = item;
  return { action: "save", id, title, time, repeat, date: date < today ? today : nextDate(date) };
}
export function largestBucket(fin, from, to) {
  const first = fin?.история?.find((x) => x.д === nextDate(from, -1))?.к;
  const last = fin?.история?.find((x) => x.д === to)?.к;
  if (!first || !last) return null;
  const entries = (fin.корзины || []).filter((x) => Number.isFinite(first[x.id]) && Number.isFinite(last[x.id])).map((x) => ({ name: x.имя, delta: last[x.id] - first[x.id] })).filter((x) => x.delta);
  return entries.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0] || null;
}
