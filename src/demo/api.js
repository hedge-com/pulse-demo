import { world, инициалы } from "./data.js";
const KEY = "pulse-demo-v1", DAY = 864e5, H3 = 108e5;
const iso = (ms) => new Date(ms + H3).toISOString();
const day = (ms) => iso(ms).slice(0, 10);
const shift = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
let state;
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
  }
};
function load() {
  try {
    state = JSON.parse(localStorage.getItem(KEY));
  } catch {
  }
  if (state?.v === 1) return;
  state = { v: 1, ...инициалы(day(Date.now()), Date.now()) };
}
load();
let memo, memoKey = "", rev = 0;
const w = () => {
  const k = Math.floor(Date.now() / 3e5) + "|" + rev;
  if (k !== memoKey) {
    memo = world(state, Date.now());
    memoKey = k;
  }
  return memo;
};
const changed = () => {
  rev++;
  save();
};
class Плохо extends Error {
}
function список() {
  const date = day(Date.now()), g = { date, late: [], today: [], later: [], undated: [], done: [] };
  const rows = state.tasks.slice().sort((a, b) => (b.completed || 0) - (a.completed || 0) || a.date.localeCompare(b.date) || (a.time === "" ? 1 : 0) - (b.time === "" ? 1 : 0) || a.time.localeCompare(b.time) || a.id - b.id);
  for (const { id, title, date: d, time, completed, repeat } of rows) {
    const key = completed != null ? "done" : !d ? "undated" : d < date ? "late" : d === date ? "today" : "later";
    g[key].push({ id, title, date: d, time, completed, repeat });
  }
  return g;
}
function следующая(x) {
  const d = new Date(x.date);
  if (x.repeat === "monthly") {
    const anchor = x.anchor || Number(x.date.slice(-2));
    d.setUTCMonth(d.getUTCMonth() + 2, 0);
    d.setUTCDate(Math.min(anchor, d.getUTCDate()));
    x.anchor = anchor;
  } else d.setUTCDate(d.getUTCDate() + (x.repeat === "weekly" ? 7 : 1));
  state.tasks.push({ id: state.next++, title: x.title, date: d.toISOString().slice(0, 10), time: x.time, completed: null, repeat: x.repeat, anchor: x.anchor });
}
function задача({ action, id, title, date = "", time = "", done, repeat }) {
  const x = state.tasks.find((t) => t.id === id);
  if (id !== void 0 && !x) throw new Плохо("Задача уже удалена");
  if (action === "save") {
    title = String(title || "").trim();
    if (!title || title.length > 240) throw new Плохо("Введите название до 240 символов");
    if (time && !date) throw new Плохо("Для напоминания нужны дата и время");
    if (repeat === void 0) repeat = x?.repeat || "";
    if (repeat && !date) throw new Плохо("Для повтора нужны дата и период");
    if (!x) state.tasks.push({ id: state.next++, title, date, time, completed: null, repeat });
    else {
      if (x.date !== date || x.time !== time) x.dismissed = false;
      if (x.date !== date) delete x.anchor;
      Object.assign(x, { title, date, time, repeat });
    }
  } else if (action === "done") {
    if (done && x.repeat && !x.continued) {
      x.continued = true;
      следующая(x);
    }
    x.completed = done ? x.completed ?? Date.now() : null;
  } else if (action === "dismiss") x.dismissed = true;
  else if (action === "delete") state.tasks = state.tasks.filter((t) => t !== x);
  else throw new Плохо("Неизвестное действие");
  changed();
  return { ok: true };
}
const crm = (key) => state.crm[key] ??= { tags: [], notes: [], links: [] };
function досье(key) {
  const p = w().person(key);
  if (!p) return { ошибка: "Нет такого человека", события: [], сообщения: [], комментарии: [] };
  const c = state.crm[key] || { tags: [], notes: [], links: [] };
  const связи = w().links(key);
  const th = связи.find((x) => x.ключ.startsWith("th:"));
  return { ...p, ключ: key, метки: c.tags, заметки: c.notes.slice().reverse(), связиПодробно: связи, никThreads: key.startsWith("tg:") && th ? th.ключ.slice(3) : null };
}
const post = {
  "/api/tasks": задача,
  "/api/goals"({ цели }) {
    const known = w().me().характеристики.map((x) => x.id);
    const rows = (цели || []).slice(0, 12).map((g, i) => {
      const n = Number(String(g.цель).replace(/\s/g, "").replace(",", "."));
      if (!known.includes(g.метрика)) throw new Плохо("цель привязана к неизвестной характеристике");
      if (!(n > 0)) throw new Плохо("у цели нужна цифра больше нуля");
      return { id: g.метрика + i, имя: String(g.имя || "").trim().slice(0, 80) || g.метрика, метрика: g.метрика, цель: n, срок: null };
    });
    state.goals = rows;
    changed();
    return rows;
  },
  "/api/done"({ kind, ref }) {
    state.answered.push(kind + ":" + ref);
    changed();
    return { ok: true };
  },
  "/api/match"({ tg, th, yes }) {
    state.matches[tg + "|" + th] = !!yes;
    changed();
    return { ok: true };
  },
  "/api/tag"({ key, tag, on = true }) {
    const c = crm(key);
    c.tags = c.tags.filter((t) => t !== tag);
    if (on) c.tags.push(tag);
    changed();
    return досье(key);
  },
  "/api/note"({ key, text }) {
    crm(key).notes.push({ id: "n" + state.next++, at: Date.now(), text: String(text).slice(0, 2e3) });
    changed();
    return досье(key);
  },
  "/api/note/delete"({ id }) {
    for (const c of Object.values(state.crm)) c.notes = c.notes.filter((n) => n.id !== id);
    changed();
    return { ok: true };
  },
  "/api/link"({ a, b, on = true }) {
    const [tg, th] = a.startsWith("tg:") ? [a, b] : [b, a];
    if (!tg.startsWith("tg:") || !th.startsWith("th:") || !w().person(tg) || !w().person(th)) throw new Плохо("Не нашёл такого человека в демо");
    state.matches[tg + "|" + th] = !!on;
    changed();
    return досье(a);
  },
  "/api/social/idea"({ day: d, decision, url }) {
    const old = state.ideas[d] || {};
    if (decision === "ссылка") {
      if (!/^https:\/\/\S+$/.test(url || "")) throw new Плохо("Проверь ссылку");
      old.ссылка = url;
    } else old.решение = decision;
    state.ideas[d] = old;
    changed();
    return { ok: true };
  },
  "/api/fin/asset"(b) {
    if (b.действие === "удалить") state.assets.splice(Number(b.индекс), 1);
    else {
      const n = Number(String(b.стоимость).replace(/\s/g, "").replace(",", "."));
      if (!String(b.имя || "").trim() || !(n > 0)) throw new Плохо("Нужны название и стоимость");
      if (b.с && !/^\d{4}-\d\d-\d\d$/.test(b.с)) throw new Плохо("Проверь дату");
      state.assets.push({ имя: String(b.имя).trim().slice(0, 80), стоимость: n, код: b.валюта || "RUB", с: b.с || null });
    }
    changed();
    return { ok: true };
  },
  "/api/fin/bucket"({ id, корзина }) {
    state.buckets[id] = корзина;
    changed();
    return { ok: true };
  },
  "/api/fin/rate"({ id, ставка }) {
    const n = Number(String(ставка).replace(",", "."));
    if (!(n > 0 && n < 100)) throw new Плохо("Ставка должна быть от 0 до 100");
    state.rates[id] = n;
    changed();
    return { ok: true };
  },
  "/api/workouts"(b) {
    if (b.action === "remove") state.training = state.training.filter((x) => x.id !== b.id);
    else {
      const row = { id: b.id || state.next++, revision: (b.revision || 0) + 1, day: b.day, name: b.name, start: b.start, duration: b.duration, effort: b.effort, memo: b.memo || "" };
      state.training = [row, ...state.training.filter((x) => x.id !== row.id)].sort((a, c) => c.day.localeCompare(a.day));
      b.id = row.id;
    }
    changed();
    return { rows: state.training, id: b.id };
  }
};
function read(path, q) {
  const m = w();
  const days = Number(q.get("days")) || 30;
  let r;
  switch (path) {
    case "/api/tasks":
      return список();
    case "/api/tasks/reminders": {
      const now = iso(Date.now()).slice(0, 16);
      return state.tasks.filter((x) => x.completed == null && !x.dismissed && x.date && x.time && x.date + "T" + x.time <= now).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map(({ id, title, date, time }) => ({ id, title, date, time }));
    }
    case "/api/iphone":
      return m.calendar();
    case "/api/me":
      return m.me(список());
    case "/api/briefs":
      return m.briefs();
    case "/api/fin":
      return m.fin();
    case "/api/fin/ops":
      return m.ops({ q: q.get("q"), month: q.get("month"), b: q.get("b"), cat: q.get("cat") });
    case "/api/health":
      return { ...m.health(), training: state.training };
    case "/api/health/pulse":
      return { minutes: m.pulse(q.get("day")) };
    case "/api/social":
      return m.social(days);
    case "/api/posts":
      return q.get("compare") ? m.posts(days) : m.posts(days).текущие.filter((x) => !q.get("platform") || x.площадка === q.get("platform"));
    case "/api/social/activity":
      return m.activity(days);
    case "/api/social/morning":
      return m.morning();
    case "/api/discussion":
      return m.discussion(days, Number(q.get("offset")) || 0);
    case "/api/inbox":
      return m.inbox();
    case "/api/matches":
      return m.matches();
    case "/api/instagram/panel":
      return m.instagram();
    case "/api/instagram/inbox":
      return m.instagramInbox();
  }
  if (r = path.match(/^\/api\/fin\/account\/(.+)$/)) return m.account(decodeURIComponent(r[1]));
  if (r = path.match(/^\/api\/health\/day\/(.+)$/)) return m.healthDay(r[1]);
  if (r = path.match(/^\/api\/post\/(\d+)$/)) return m.post(Number(r[1]));
  if (r = path.match(/^\/api\/person\/(\d+)$/)) return досье("tg:" + r[1]);
  if (r = path.match(/^\/api\/who\/(.+)$/)) return досье("th:" + decodeURIComponent(r[1]));
  return null;
}
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url, "http://demo.invalid");
  const path = decodeURI(url.pathname);
  try {
    if ((init.method || "GET") === "POST") {
      if (!post[path]) return json({ ошибка: "В демо это отключено" }, 404);
      return json(post[path](JSON.parse(init.body || "{}")));
    }
    const data = read(path, url.searchParams);
    return data == null ? json({ ошибка: "В демо этого нет" }, 404) : json(data);
  } catch (e) {
    if (e instanceof Плохо) return json({ ошибка: e.message }, 400);
    console.error(e);
    return json({ ошибка: "Сбой демо" }, 500);
  }
};
document.getElementById("demo-reset").onclick = () => {
  if (!confirm("Вернуть исходные данные? Твои изменения в демо пропадут.")) return;
  try {
    for (const k of Object.keys(localStorage)) if (/^(pulse|os-|dc-)/.test(k)) localStorage.removeItem(k);
  } catch {
  }
  location.hash = "#/";
  location.reload();
};
