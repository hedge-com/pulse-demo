import { уровень, totalLevel } from "../ui/periods.js";
import { posts as TEXTS, people as PEOPLE, threadsOnly, comments as COMMENTS, replies as REPLIES, foreign as FOREIGN } from "./texts.js";
const DAY = 864e5, H3 = 108e5;
const dayOf = (ms) => new Date(ms + H3).toISOString().slice(0, 10);
const shift = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
const at = (d, time) => Date.parse(d + "T" + time + ":00+03:00");
const r2 = (n) => Math.round(n * 100) / 100;
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const weekday = (d) => (new Date(d).getUTCDay() + 6) % 7;
const monthEnd = (d) => shift(d, 1).slice(0, 7) !== d.slice(0, 7);
const hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(Math.floor(m % 60)).padStart(2, "0");
function rng(seed) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ h >>> 15, 2246822507);
    h = Math.imul(h ^ h >>> 13, 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
const span = (r, a, b) => a + r() * (b - a);
const pick = (r, xs) => xs[Math.floor(r() * xs.length)];
export function инициалы(today, now) {
  const t = (id2, title, n, time = "", repeat = "", completed = null) => ({ id: id2, title, date: n == null ? "" : shift(today, n), time, repeat, completed });
  const done = (id2, title, n, time) => ({ ...t(id2, title, -n), completed: at(shift(today, -n), time) });
  const old = [
    "Снять видео про пересадку",
    "Записаться к стоматологу",
    "Заказать перлит",
    "Разобрать почту",
    "Отправить смету заказчику",
    "Поздравить соседей",
    "Купить билеты",
    "Подготовить план поста",
    "Обновить портфолио",
    "Оплатить домофон",
    "Полить растения",
    "Прочитать главу книги",
    "Собрать черенки для обмена",
    "Созвон со студией",
    "Починить полку"
  ];
  const tasks = [
    t(1, "Отправить эскиз балкона заказчику", 0, "11:30"),
    t(2, "Полить растения", 0, "", "weekly"),
    t(3, "Снять короткое видео про лампу", 0),
    t(4, "Продлить абонемент в бассейн", -2),
    t(5, "Созвон со студией по весеннему проекту", 1, "12:00"),
    t(6, "Заказать грунт и перлит", 2),
    t(7, "Забрать горшки из мастерской", 3, "18:30"),
    t(8, "Протереть листья фикуса", 6, "", "monthly"),
    t(9, "Выбрать курс по рисованию", null),
    t(10, "Собрать идеи для встречи подписчиков", null),
    ...now > at(today, "09:10") ? [{ ...t(11, "Ответить на письма", 0), completed: at(today, "09:05") }] : []
  ];
  let id = 20;
  for (let i = 1; i < 75; i++) {
    const r = rng("дело" + shift(today, -i)), n = weekday(shift(today, -i)) > 4 ? r() * 2 | 0 : 1 + (r() * 2.6 | 0);
    for (let j = 0; j < n; j++) tasks.push(done(id++, old[(i * 4 + j * 7) % old.length], i, hhmm(600 + j * 170 + r() * 90)));
  }
  return {
    next: 1e3,
    tasks,
    goals: [
      { id: "капитал", имя: "Капитал 2 млн ₽", метрика: "капитал", цель: 2e6 },
      { id: "доход", имя: "Доход 250 тысяч в месяц", метрика: "доход", цель: 25e4 },
      { id: "аудитория", имя: "8 000 подписчиков", метрика: "аудитория", цель: 8e3 },
      { id: "здоровье", имя: "Год заботы о себе", метрика: "здоровье", цель: 365 }
    ],
    answered: [],
    matches: {},
    ideas: {},
    buckets: {},
    rates: {},
    assets: [{ имя: "Велосипед", стоимость: 95e3, код: "RUB", с: null }],
    crm: {
      "tg:103": { tags: ["клиент"], links: [], notes: [{ id: "n1", at: at(shift(today, -6), "15:20"), text: "Хочет озеленить лоджию, шесть метров. Вернуться с эскизом после праздников." }] },
      "tg:108": { tags: ["партнёр"], links: [], notes: [] },
      "tg:114": { tags: ["эксперт"], links: [], notes: [] }
    },
    training: [[2, "Бассейн", "08:10", 45, 6, "Кроль, 1 500 метров"], [4, "Силовая", "19:00", 55, 7, ""], [7, "Бассейн", "08:10", 45, 5, ""]].map(([n, name, start, duration, effort, memo], i) => ({ id: 900 + i, revision: 1, day: shift(today, -n), name, start, duration, effort, memo }))
  };
}
const КОРЗИНЫ = [
  { id: "деньги", имя: "Деньги на жизнь", про: "карта и наличные" },
  { id: "подушка", имя: "Подушка", про: "вклад и накопительный счёт" },
  { id: "инвестиции", имя: "Инвестиции", про: "паи фондов у брокера" },
  { id: "валюта", имя: "Валюта", про: "долларовый счёт", валюта: "USD" },
  { id: "имущество", имя: "Имущество", про: "оценка вручную" },
  { id: "мнедолжны", имя: "Мне должны", про: "то, что вернут" },
  { id: "долги", имя: "Долги", про: "кредит и кредитная карта" }
];
const СЧЕТА = {
  card: { имя: "Карта на каждый день", тип: "ccard", код: "RUB", корзина: "деньги", b: 96400 },
  cash: { имя: "Наличные", тип: "cash", код: "RUB", корзина: "деньги", b: 9e3 },
  savings: { имя: "Накопительный счёт", тип: "deposit", код: "RUB", корзина: "подушка", ставка: 11.5, b: 148e3 },
  deposit: { имя: "Вклад «Надёжный»", тип: "deposit", код: "RUB", корзина: "подушка", ставка: 14.2, b: 38e4 },
  broker: { имя: "Брокерский счёт · фонды", тип: "deposit", код: "RUB", корзина: "инвестиции", b: 236e3 },
  usd: { имя: "Долларовый счёт", тип: "checking", код: "USD", корзина: "валюта", ставка: 2.5, b: 1850 },
  friend: { имя: "Долг Дениса", тип: "debt", код: "RUB", корзина: "мнедолжны", b: 0 },
  credit: { имя: "Кредитная карта", тип: "ccard", код: "RUB", корзина: "долги", ставка: 27.9, лимит: 135e3, b: -14200 },
  loan: { имя: "Кредит на ремонт", тип: "loan", код: "RUB", корзина: "долги", ставка: 16.4, b: -428e3 }
};
const ПОДПИСКИ = [[9, "Музыка", 299], [14, "Облако для фото", 149], [21, "Кино онлайн", 399]];
function money(state, today) {
  const start = (() => {
    const d = /* @__PURE__ */ new Date(today.slice(0, 7) + "-01");
    d.setUTCMonth(d.getUTCMonth() - 13);
    return d.toISOString().slice(0, 10);
  })();
  const n = (Date.parse(today) - Date.parse(start)) / DAY + 1;
  const dates = Array.from({ length: n }, (_, i) => shift(start, i));
  const bal = Object.fromEntries(Object.entries(СЧЕТА).map(([id, a]) => [id, a.b]));
  const корзина = (id) => state.buckets[id] || СЧЕТА[id].корзина;
  const series = Object.fromEntries(Object.keys(bal).map((id) => [id, []]));
  const ops = [], rates = [], days = [], flow = [];
  const eur = (rate2) => rate2 * 1.09;
  let rate = 84.2, no = 1;
  for (const [i, d] of dates.entries()) {
    const r = rng("деньги" + d), dd = +d.slice(8), m = +d.slice(5, 7), wd = weekday(d);
    const prevRate = rate;
    if (i && wd < 5) rate = r2(Math.max(74, Math.min(95, rate + (r() - 0.5) * 0.95 + (84 - rate) * 0.012)));
    rates.push(rate);
    const rub = (id, v) => СЧЕТА[id].код === "USD" ? v * rate : v;
    const D = { доход: 0, капитал: 0, расход: 0, возврат: 0, переводы: 0, началоУчёта: 0, переоценка: bal.usd * (rate - prevRate) };
    const F = {};
    const fl = (id, k, v) => {
      (F[id] ??= { gain: 0, flow: 0 })[k] += v;
    };
    const push = (o) => ops.push({ id: "op" + no++, день: d, кто: null, коммент: null, категория: "", приход: 0, расход: 0, ...o });
    const spend = (cat, sumv, who, acc, note = null) => {
      const from = acc || (r() < 0.13 ? "credit" : bal.cash > 1500 && r() < 0.1 ? "cash" : "card");
      const v = Math.round(sumv);
      bal[from] -= v;
      D.расход += v;
      fl(from, "flow", -v);
      push({ вид: "расход", категория: cat, кто: who, коммент: note, outAcc: from, inAcc: from, расход: v });
    };
    const income = (cat, v, who, note = null) => {
      v = Math.round(v);
      bal.card += v;
      D.доход += v;
      fl("card", "flow", v);
      push({ вид: "доход", категория: cat, кто: who, коммент: note, inAcc: "card", outAcc: "card", приход: v });
    };
    const move = (a, b, v, note = null) => {
      const back = СЧЕТА[b].код === "USD" ? r2(v / rate) : v;
      bal[a] -= v;
      bal[b] += back;
      D.переводы += rub(b, back) - rub(a, v);
      fl(a, "flow", -v);
      fl(b, "flow", back);
      push({ вид: "перевод", категория: "", коммент: note, outAcc: a, inAcc: b, расход: v, приход: back });
    };
    const interest = (id) => {
      const v = r2(bal[id] * СЧЕТА[id].ставка / 1200);
      bal[id] += v;
      D.капитал += rub(id, v);
      fl(id, "gain", v);
      push({ вид: "капитал+", категория: "Проценты", кто: СЧЕТА[id].имя, inAcc: id, outAcc: id, приход: v });
    };
    if (wd < 5) {
      const g = r2(bal.broker * ((r() - 0.5) * 0.0125 + 6e-4));
      bal.broker += g;
      D.капитал += g;
      fl("broker", "gain", g);
    }
    if (dd === 5) income("Зарплата", 68e3, "Студия «Контур»", "аванс");
    if (dd === 20) income("Зарплата", 82e3, "Студия «Контур»");
    if ((dd === 12 || dd === 27) && r() < 0.82) income("Проекты", Math.round(span(r, 12, 36)) * 1e3, pick(r, ["Озеленение лоджии", "Проект террасы", "Консультация и подбор растений"]));
    if (dd === 3) spend("Аренда", 46e3, "Аренда квартиры", "card");
    if (dd === 8) spend("Дом", span(r, 5900, 7800), "Коммунальные услуги", "card");
    if (dd === 6) spend("Спорт", 4600, "Бассейн", "card", "абонемент");
    for (const [on, name, v] of ПОДПИСКИ) if (dd === on) spend("Подписки", v, name, "card");
    if (dd === 11 && bal.loan < -1e3) {
      const pct = Math.round(-bal.loan * СЧЕТА.loan.ставка / 1200);
      spend("Проценты по кредиту", pct, "Кредит на ремонт", "card");
      move("card", "loan", Math.min(-Math.round(bal.loan), 17200 - pct), "платёж по кредиту");
    }
    if (dd === 16) move("card", "cash", 6e3, "снял наличные");
    if (dd === 24 && bal.credit < -1) move("card", "credit", Math.round(-bal.credit), "погашение без процентов");
    if (dd === 26) move("card", "broker", 15e3, "покупка паёв");
    if (dd === 15 && m % 2) move("card", "usd", 12e3, "обмен валюты");
    if (d === shift(today, -38)) move("card", "friend", 15e3, "одолжил до февраля");
    if (r() < 0.58) spend("Продукты", span(r, 680, 3300), pick(r, ["Лавка у дома", "Рынок", "Супермаркет"]));
    if (r() < 0.36) spend("Кафе", span(r, 320, 2100), pick(r, ["Кофейня на углу", "Пекарня", "Обед с коллегами"]));
    if (r() < 0.4) spend("Транспорт", span(r, 120, 760), pick(r, ["Такси", "Метро и автобусы"]));
    if (r() < 0.1) spend("Растения", span(r, 600, 4300), pick(r, ["Питомник", "Садовый центр"]));
    if (r() < 0.045) spend("Одежда", span(r, 2200, 8900), "Магазин одежды");
    if (r() < 0.06) spend("Здоровье", span(r, 450, 4200), pick(r, ["Аптека", "Клиника"]));
    if (r() < 0.045) spend("Подарки", span(r, 1200, 5200), "Подарок");
    if (r() < 0.05) spend("Развлечения", span(r, 700, 3600), pick(r, ["Кинотеатр", "Выставка", "Настольные игры"]));
    if (m === 7 && dd > 9 && dd < 20) spend("Путешествия", span(r, 2600, 9400), pick(r, ["Гостиница", "Экскурсия", "Кафе у моря"]), "card");
    if (m === 6 && dd === 25) spend("Путешествия", 28400, "Билеты", "card");
    if (dd === 18 && r() < 0.35) {
      const v = Math.round(span(r, 1500, 4200));
      bal.card += v;
      D.возврат += v;
      fl("card", "flow", v);
      push({ вид: "возврат", категория: "Одежда", кто: "Магазин одежды", inAcc: "card", outAcc: "card", приход: v });
    }
    if (monthEnd(d)) {
      interest("savings");
      interest("deposit");
      interest("usd");
    }
    if (dd === 28 && bal.card > 75e3) move("card", "savings", Math.floor((bal.card - 62e3) / 1e3) * 1e3, "в подушку");
    const к = Object.fromEntries(КОРЗИНЫ.map((x) => [x.id, 0]));
    for (const id in bal) {
      bal[id] = r2(bal[id]);
      series[id].push(bal[id]);
      к[корзина(id)] += rub(id, bal[id]);
    }
    const assetsAt = (x) => sum(state.assets.filter((a) => !a.с || a.с <= x).map((a) => a.стоимость * (a.код === "USD" ? rate : a.код === "EUR" ? eur(rate) : 1)));
    к.имущество += assetsAt(d);
    if (i) {
      const added = state.assets.filter((a) => a.с === d);
      D.началоУчёта = sum(added.map((a) => a.стоимость * (a.код === "USD" ? rate : a.код === "EUR" ? eur(rate) : 1)));
    }
    const всего = sum(Object.values(к));
    days.push({ день: d, всего, к, ...D, заработано: D.доход + D.капитал });
    flow.push(F);
  }
  return { dates, rates, series, ops, days, flow, корзина, bal };
}
function xirr(rows) {
  const t0 = Date.parse(rows[0][0]), f = (x) => sum(rows.map(([d, v]) => v / (1 + x) ** ((Date.parse(d) - t0) / DAY / 365)));
  let lo = -0.95, hi = 10;
  if (f(lo) * f(hi) > 0) return null;
  for (let i = 0; i < 70; i++) {
    const m = (lo + hi) / 2;
    f(lo) * f(m) <= 0 ? hi = m : lo = m;
  }
  return (lo + hi) / 2;
}
function finance(state, today, now) {
  const M = money(state, today), { dates, rates, series, ops, days, flow, корзина } = M;
  const rate = rates.at(-1), last = days.at(-1);
  const ids = Object.keys(СЧЕТА);
  const usdOnly = (b) => b === "валюта";
  const track = (b) => {
    const mine = ids.filter((id) => корзина(id) === b);
    const conv = (id, i, v) => СЧЕТА[id].код === "USD" && !usdOnly(b) ? v * rates[i] : СЧЕТА[id].код === "RUB" && usdOnly(b) ? v / rates[i] : v;
    return dates.map((d, i) => ({
      d,
      v: sum(mine.map((id) => conv(id, i, series[id][i]))),
      gain: sum(mine.map((id) => conv(id, i, flow[i][id]?.gain || 0))),
      flow: sum(mine.map((id) => conv(id, i, flow[i][id]?.flow || 0)))
    }));
  };
  const period = (rows, from) => {
    const a = rows.findIndex((x) => x.d >= from), part = rows.slice(Math.max(1, a));
    const base = rows[Math.max(0, a - 1)].v;
    if (!(base > 0)) return null;
    let twr = 1, prev = base;
    for (const x of part) {
      if (prev > 0) twr *= 1 + x.gain / prev;
      prev = x.v;
    }
    const flows = [[rows[Math.max(0, a - 1)].d, -base], ...part.filter((x) => x.flow).map((x) => [x.d, -x.flow]), [part.at(-1).d, part.at(-1).v]];
    return { from: part[0].d, to: part.at(-1).d, gain: sum(part.map((x) => x.gain)), twr: twr - 1, xirr: xirr(flows) };
  };
  const month0 = today.slice(0, 7) + "-01", year0 = shift(today, -364);
  const months = [...new Set(dates.map((d) => d.slice(0, 7)))];
  const tracks = Object.fromEntries(["подушка", "инвестиции", "валюта"].map((b) => [b, track(b)]));
  const total = days.map((x, i) => ({ d: x.день, v: x.всего, gain: x.капитал + x.переоценка, flow: i ? x.всего - days[i - 1].всего - x.капитал - x.переоценка : 0 }));
  const анализ = {}, доходность = {};
  for (const [b, rows] of [...Object.entries(tracks), ["всего", total]]) {
    const x = { month: period(rows, month0), all: period(rows, year0) };
    if (x.month && x.all) анализ[b] = x;
    if (b === "всего") continue;
    const ряд = months.map((m) => {
      const part = rows.filter((x2) => x2.d.startsWith(m)), i = rows.indexOf(part[0]);
      const начало = i ? rows[i - 1].v : part[0].v - part[0].gain - part[0].flow, внесено = sum(part.map((x2) => x2.flow)), заработал = sum(part.map((x2) => x2.gain));
      const avg = начало + sum(part.map((x2, j) => x2.flow * (part.length - j - 1) / part.length));
      return { месяц: m, начало, конец: part.at(-1).v, внесено, заработал, доходность: avg > 0 ? заработал / avg : null };
    });
    const chain = (xs) => ({ заработал: sum(xs.map((x2) => x2.заработал)), доходность: xs.reduce((a, x2) => a * (1 + (x2.доходность || 0)), 1) - 1 });
    const всё = chain(ряд);
    доходность[b] = {
      валюта: usdOnly(b) ? "USD" : "RUB",
      ряд,
      месяц: ряд.at(-1),
      за12: chain(ряд.slice(-12)),
      сНачалаГода: chain(ряд.filter((x2) => x2.месяц.startsWith(today.slice(0, 4)))),
      всё: { ...всё, годовых: (1 + всё.доходность) ** (365 / dates.length) - 1 }
    };
  }
  const поМесяцам = months.map((m) => {
    const xs = days.filter((x) => x.день.startsWith(m)), my = ops.filter((o) => o.день.startsWith(m));
    const s = (k) => sum(xs.map((x) => x[k]));
    const group = (kind, key) => {
      const g = {};
      for (const o of my) if (o.вид === kind) g[o.категория] = (g[o.категория] || 0) + o[key];
      return g;
    };
    const cats = group("расход", "расход");
    for (const [k, v] of Object.entries(group("возврат", "приход"))) cats[k] = (cats[k] || 0) - v;
    const i = days.indexOf(xs[0]), before = i ? days[i - 1].всего : xs[0].всего - xs[0].заработано + xs[0].расход;
    const доход = s("доход"), капитал = s("капитал"), расход = s("расход") - s("возврат"), всегоДоход = доход + капитал, изменение = xs.at(-1).всего - before;
    return {
      месяц: m,
      доход,
      расход,
      возврат: s("возврат"),
      капитал,
      корректировки: 0,
      началоУчёта: s("началоУчёта"),
      поКатегориям: cats,
      доходыПоКатегориям: group("доход", "приход"),
      всегоДоход,
      отложил: всегоДоход - расход,
      нормаСбережений: всегоДоход > 0 ? (всегоДоход - расход) / всегоДоход : null,
      капиталНаКонец: xs.at(-1).всего,
      изменение,
      курсыИПрочее: изменение - всегоДоход + расход - s("началоУчёта")
    };
  });
  const nextMonthEnd = (() => {
    let d = today;
    while (!monthEnd(d)) d = shift(d, 1);
    return d === today ? (() => {
      d = shift(d, 1);
      while (!monthEnd(d)) d = shift(d, 1);
      return d;
    })() : d;
  })();
  const счета = ids.map((id) => {
    const a = СЧЕТА[id], остаток = series[id].at(-1);
    return {
      id,
      имя: a.имя,
      тип: a.тип,
      код: a.код,
      остаток,
      руб: a.код === "USD" ? остаток * rate : остаток,
      корзина: корзина(id),
      корзинаБаза: корзина(id),
      вБалансе: true,
      ставка: state.rates[id] ?? a.ставка ?? null,
      срок: null,
      открыт: dates[0],
      лимит: a.лимит || 0,
      архив: false,
      вручную: !!state.buckets[id],
      последняяОперация: ops.findLast((o) => o.inAcc === id || o.outAcc === id)?.день || null,
      последнийСнимок: null
    };
  });
  const paidIn = (from, test) => ops.filter((o) => o.вид === "капитал+" && o.день >= from && test(o.inAcc));
  const sinceMonth = today === month0 || !monthEnd(today) ? +today.slice(8) : 0;
  const рублёвые = ["savings", "deposit"].map((id) => {
    const a = счета.find((x) => x.id === id), вМесяц = a.остаток * a.ставка / 1200, pay = ops.findLast((o) => o.вид === "капитал+" && o.inAcc === id);
    const срокДо = id === "deposit" ? shift(today, 96) : null;
    return {
      id,
      имя: a.имя,
      остаток: a.остаток,
      ставка: a.ставка,
      откуда: state.rates[id] ? "вручную" : "банк",
      известна: a.ставка,
      факт: null,
      изменилась: false,
      накапало: a.остаток * a.ставка / 36500 * sinceMonth,
      вМесяц,
      выплата: nextMonthEnd,
      последняя: pay ? { день: pay.день, сумма: pay.приход } : null,
      безВыплаты: false,
      срокДо,
      доКонца: срокДо ? a.остаток * a.ставка / 36500 * 96 : null,
      вклад: id === "deposit",
      копилка: false
    };
  });
  const full = поМесяцам.at(-2), база = sum(рублёвые.map((x) => x.остаток));
  const outcome = (from) => {
    const rub = sum(paidIn(from, (id) => id !== "usd").map((o) => o.приход)), i0 = dates.findIndex((d) => d >= from);
    const rest = sum(dates.slice(i0).map((d, j) => {
      const F = flow[i0 + j];
      return (F.broker?.gain || 0) + (F.usd?.gain || 0) * rates[i0 + j];
    }));
    const fx = sum(days.slice(i0).map((x) => x.переоценка));
    const pair = (v) => [v, v / rate];
    return { от: dates[i0], до: today, рубли: pair(rub), доллары: pair(rest), курс: pair(fx), итого: pair(rub + rest) };
  };
  const рубли = {
    счета: рублёвые,
    ставка: sum(рублёвые.map((x) => x.остаток * x.ставка)) / база,
    остатокСоСтавкой: база,
    вМесяц: sum(рублёвые.map((x) => x.вМесяц)),
    накапало: sum(рублёвые.map((x) => x.накапало)),
    заМесяц: 0,
    заГод: sum(paidIn(today.slice(0, 4) + "-01-01", (id) => id !== "usd").map((o) => o.приход)),
    подРукой: last.к.деньги,
    подушка: last.к.подушка,
    запас: { месяц: full.месяц, расход: full.расход, месяцев: last.к.подушка / full.расход },
    периоды: { месяц: outcome(month0), всё: outcome(year0) }
  };
  const plan = { Аренда: 46e3, Продукты: 36e3, Кафе: 15e3, Транспорт: 6500, Растения: 8e3, Дом: 7500, Спорт: 4600, Здоровье: 5e3, Развлечения: 5e3, Подписки: 900 };
  const cur = поМесяцам.at(-1);
  const next = (dd) => {
    let d = shift(today, 1);
    while (+d.slice(8) !== dd) d = shift(d, 1);
    return d;
  };
  const inflation = 7.4, real = (n) => ((1 + n / 100) / (1 + inflation / 100) - 1) * 100;
  const returns = Object.fromEntries(["подушка", "инвестиции"].filter((b) => доходность[b]).map((b) => {
    const n = доходность[b].ряд.slice(-13, -1).reduce((a, x) => a * (1 + (x.доходность || 0)), 1) * 100 - 100;
    return [b, { nominal: n, real: real(n) }];
  }));
  const name = (id) => СЧЕТА[id].имя;
  const view = ops.map((o) => ({ ...o, из: name(o.outAcc), в: name(o.inAcc), валютаРасхода: СЧЕТА[o.outAcc].код, валютаПрихода: СЧЕТА[o.inAcc].код })).reverse();
  const обновлено = now - 4 * 6e4;
  return { M, view, счета, поМесяцам, api: {
    сегодня: today,
    обновлено,
    сверено: true,
    разбор: Object.fromEntries(days.map((x) => [x.день, {
      всего: x.всего,
      расход: x.расход,
      возврат: x.возврат,
      переоценка: x.переоценка,
      переводы: x.переводы,
      вне: 0,
      архив: 0,
      сменаИсточника: 0,
      началоУчёта: x.началоУчёта,
      корректировки: 0
    }])),
    анализ,
    доходность,
    поМесяцам,
    счета,
    корзины: КОРЗИНЫ,
    имущество: state.assets,
    рубли,
    подписки: ПОДПИСКИ.map(([dd, n, v]) => ({ date: view.find((o) => o.кто === n).день, name: n, currency: "RUB", amount: v, next: next(dd) })),
    фонды: [{ name: "Отпуск у моря", target: 12e4, balance: 64e3, monthly: false, added: 0 }, { name: "Новая камера", target: 85e3, balance: 31500, monthly: false, added: 0 }],
    курсы: { USD: rate, EUR: rate * 1.09 },
    капитал: { день: today, всего: last.всего, курсUSD: rate, usd: last.всего / rate, заработано: last.заработано, расход: last.расход, корзины: last.к },
    история: days.map((x) => ({ д: x.день, в: x.всего, к: x.к })),
    поДням: days.map((x, i) => [x.день, rates[i], x.заработано]),
    бюджет: { месяц: today.slice(0, 7), строки: Object.entries(plan).map(([k, v]) => ({ категория: k, план: v, факт: cur.поКатегориям[k] || 0 })) },
    планы: [
      [3, -46e3, "Аренда квартиры", "card"],
      [5, 68e3, "Студия «Контур», аванс", "card"],
      [6, -4600, "Бассейн", "card"],
      [8, -6800, "Коммунальные услуги", "card"],
      [11, -17200, "Кредит на ремонт", "card"],
      [20, 82e3, "Студия «Контур»", "card"],
      [26, -15e3, "Покупка паёв", "card"]
    ].map(([dd, v, k, a]) => ({ день: next(dd), сумма: v, счёт: name(a), категория: "", кто: k, коммент: null })).sort((a, b) => a.день.localeCompare(b.день)),
    ориентиры: { at: now, month: months.at(-2), rate: 15, inflation, stale: false, returns }
  } };
}
const МЕНЮ = [
  [["Овсянка с ягодами", 390, 14, 11, 58], ["Кофе с молоком", 70, 4, 3, 6]],
  [["Омлет с сыром и томатами", 430, 29, 31, 8], ["Хлеб цельнозерновой", 95, 4, 1, 18]],
  [["Сырники со сметаной", 470, 29, 20, 42]],
  [["Гречка с яйцом", 410, 20, 13, 54]]
];
const ОБЕД = [
  [["Куриное филе на гриле", 310, 54, 9, 1], ["Булгур с овощами", 290, 9, 8, 46]],
  [["Борщ", 240, 12, 10, 24], ["Котлета из индейки", 260, 30, 13, 6]],
  [["Паста с лососем", 610, 36, 22, 65]],
  [["Рис с говядиной", 590, 40, 18, 66]],
  [["Боул с тунцом и киноа", 540, 41, 17, 55]]
];
const ПЕРЕКУС = [[["Творог с мёдом", 210, 25, 5, 17]], [["Яблоко и орехи", 230, 5, 16, 20]], [["Йогурт натуральный", 140, 12, 4, 14]]];
const УЖИН = [
  [["Запечённая треска", 260, 44, 8, 1], ["Салат с оливковым маслом", 180, 3, 16, 7]],
  [["Индейка с тушёными овощами", 430, 42, 17, 25]],
  [["Омлет с зеленью", 340, 24, 25, 5], ["Салат", 120, 3, 9, 7]],
  [["Чечевичный суп", 380, 24, 10, 48]]
];
const ТРЕНИРОВКИ = { 1: ["Бассейн · 45 минут · 1 500 м", 490, 45, 128], 3: ["Силовая · 55 минут · всё тело", 1140, 55, 124], 5: ["Бассейн · 45 минут · 1 600 м", 600, 45, 131], 6: ["Прогулка по парку · 1 ч 20 мин", 690, 80, 104] };
function bodyDay(d, today, now) {
  const r = rng("тело" + d), ago = (Date.parse(today) - Date.parse(d)) / DAY, isToday = d === today;
  const minute = isToday ? Math.floor((now - at(d, "00:00")) / 6e4) : 1439;
  const w = r() < 0.9 ? ТРЕНИРОВКИ[weekday(d)] : null;
  const sleepLen = Math.round(span(r, 372, 496) + (weekday(d) > 4 ? 22 : 0)), wake = Math.round(span(r, 395, 452));
  const parts = [];
  let left = sleepLen, c = 0;
  while (left > 0) {
    for (const [ф, m] of [["light", span(r, 16, 30)], ["deep", Math.max(4, span(r, 28, 42) - c * 9)], ["light", span(r, 14, 26)], ["rem", span(r, 9, 17) + c * 6], ["wake", r() < 0.55 ? span(r, 1, 5) : 0]]) {
      const v = Math.min(left, Math.round(m));
      if (v <= 0) continue;
      parts.push([ф, v]);
      if (ф !== "wake") left -= v;
    }
    c++;
  }
  if (parts.at(-1)[0] === "wake") parts.pop();
  const total = sum(parts.map((x) => x[1])), begin = at(d, "00:00") + (wake - total) * 6e4;
  let t = begin;
  const интервалы = parts.map(([фаза, m]) => ({ от: t, до: t += m * 6e4, фаза }));
  const sec = (ф) => sum(parts.filter((p) => p[0] === ф).map((p) => p[1])) * 60;
  const сон = {
    интервалы,
    пробуждения: parts.filter((p) => p[0] === "wake").length,
    циклы: c,
    всего: sleepLen * 60,
    глубокий: sec("deep"),
    rem: sec("rem"),
    лёгкий: sec("light"),
    бодр: sec("wake"),
    вПостели: total * 60 + 540,
    безДанных: 0,
    непрерывно: Math.max(...parts.filter((p) => p[0] !== "wake").map((p) => p[1])) * 60 * 4,
    эффективность: Math.round(sleepLen / (total + 9) * 1e3) / 10,
    глубокийНеточно: false
  };
  const recovery = Math.max(28, Math.min(97, Math.round(64 + (sleepLen - 430) * 0.17 + (r() - 0.5) * 30))), share = isToday ? Math.max(0.42, Math.min(1, (minute - 400) / 900)) : 1;
  const strain = Math.round((w ? span(r, 10.5, 15.2) : span(r, 5.2, 9.6)) * (isToday ? Math.max(0.5, share) : 1) * 10) / 10;
  const steps = Math.round((w ? span(r, 8200, 12600) : span(r, 5600, 10400)) * share);
  const logged = isToday || r() > 0.05;
  const last = isToday ? Math.max(minute, 13 * 60 + 45) : 1440;
  const meals = !logged ? [] : [["Завтрак", МЕНЮ, 500], ["Обед", ОБЕД, 795], ["Перекус", ПЕРЕКУС, 985], ["Ужин", УЖИН, 1170]].flatMap(([type, menu, m]) => {
    const time = m + Math.round((r() - 0.5) * 36), dish = pick(r, menu), k = 0.9 + r() * 0.32;
    return time > last ? [] : dish.map(([name, kcal, p, f, c2]) => ({ name, time: hhmm(time), mealType: type, kcal: Math.round(kcal * k), protein: Math.round(p * k), fat: Math.round(f * k), carbs: Math.round(c2 * k) }));
  });
  const s = (k) => sum(meals.map((x) => x[k]));
  const weight = ago % 7 === 6 || !isToday && r() < 0.12 ? null : Math.round((81.4 + ago * 0.042 + Math.sin(ago / 3.1) * 0.28 + (r() - 0.5) * 0.36) * 10) / 10;
  const wStart = w ? w[1] : 18 * 60 + 20, samples = 90, series = Array.from({ length: samples }, (_, i) => {
    const x = i - 18;
    if (!w || x < 0 || x > w[2]) return i % 11 === 3 ? 1 : 0;
    return Math.max(1, Math.min(5, Math.round((w[3] > 120 ? 2.7 : 1.4) + Math.sin(x / 7) * 0.9 + (x > w[2] * 0.6 ? 0.6 : 0))));
  });
  const показано = !isToday || minute > wStart + samples;
  return {
    d,
    ago,
    w: !isToday || minute > wStart + (w?.[2] || 0) ? w : null,
    wStart,
    sleepLen,
    wake,
    сон,
    recovery,
    strain,
    steps,
    meals,
    weight,
    meal: meals.length ? { день: d, ккал: s("kcal"), белок: s("protein"), жиры: s("fat"), углеводы: s("carbs"), приёмов: new Set(meals.map((x) => x.time)).size } : null,
    rest: Math.round((55 - (recovery - 60) * 0.07 + (r() - 0.5) * 2) * 10) / 10,
    hrv: Math.round((52 + (recovery - 60) * 0.42 + (r() - 0.5) * 7) * 10) / 10,
    дыхание: Math.round(span(r, 13.6, 15.1) * 10) / 10,
    activeMin: Math.round((w ? w[2] + span(r, 18, 40) : span(r, 14, 46)) * share),
    burn: Math.round(2120 + (w ? 320 : 0) + r() * 210),
    zones: показано ? { limits: [96, 115, 134, 153, 172], minutes: [1, 2, 3, 4, 5].map((z) => series.filter((x) => x === z).length), samples, start: at(d, "00:00") + (wStart - 18) * 6e4, series } : null,
    begin
  };
}
function pulseOf(b, today, now) {
  const r = rng("пульс" + b.d), out = [], lim = b.d === today ? Math.floor((now - at(b.d, "00:00")) / 6e4) : 1440;
  let drift = 0;
  for (let m = 0; m < lim; m++) {
    drift = drift * 0.93 + (r() - 0.5) * 4.4;
    const sleep = m < b.wake || m > 1405;
    const x = b.w && m >= b.wStart && m < b.wStart + b.w[2] ? b.w[3] + Math.sin((m - b.wStart) / 6) * 12 : sleep ? b.rest + 2 + Math.sin(m / 45) * 3 : 73 + Math.sin(m / 60) * 6 + (m % 240 > 205 ? 12 : 0);
    out.push({ t: at(b.d, "00:00") + m * 6e4, hr: Math.round(x + drift * (sleep ? 0.45 : 1)) });
  }
  return out;
}
function body(today, now) {
  const list = Array.from({ length: 150 }, (_, i) => bodyDay(shift(today, -i), today, now));
  const profile = { цельВес: 78, стартВес: 88, ккал: 2100, белок: 135, жиры: 72, углеводы: 225, шаги: 9e3 };
  const synced = now - 7 * 6e4;
  const active = list.filter((b) => b.meal || b.w || b.steps >= profile.шаги).map((b) => b.d).reverse();
  const history = list.map((b) => ({
    key: b.d,
    weight: b.weight,
    hasEntry: !!b.meals.length,
    steps: b.steps,
    source: "браслет",
    items: b.meals,
    meal: b.meal,
    sleep: b.сон.всего,
    efficiency: b.сон.эффективность,
    preliminary: false,
    recovery: b.recovery,
    estimate: false,
    strain: b.strain,
    rest: b.rest,
    hrv: b.hrv,
    activeMin: b.activeMin
  }));
  const ряд = list.filter((b) => b.weight != null).map((b) => ({ день: b.d, кг: b.weight })).reverse();
  const band = list.slice(0, 60).map((b) => ({
    день: b.d,
    band: { progress: null, zones: b.zones },
    восстановление: b.recovery,
    покоя: b.rest,
    hrv: b.hrv,
    нагрузка: b.strain,
    сон: b.сон,
    дыхание: b.дыхание,
    калории: b.burn,
    расходЗаДень: b.burn,
    активность: b.activeMin,
    ношение: 1390,
    флаги: [],
    частично: b.d === today,
    посчитано: synced
  })).reverse();
  const eaten = list.filter((b) => b.meal);
  const ср = (k) => {
    const xs = eaten.filter((b) => b.d !== today).slice(0, 7).map((b) => b.meal[k]);
    return sum(xs) / xs.length;
  };
  const w0 = ряд.at(-1), ago = (n) => ряд.findLast((x) => x.день <= shift(today, -n))?.кг ?? null;
  const workouts = list.filter((b) => b.w).map((b) => ({ день: b.d, что: b.w[0] }));
  const pulse = pulseOf(list[0], today, now);
  let серия = 0;
  while (list[серия]?.meal) серия++;
  return { list, active, w0, profile, api: {
    сегодня: today,
    профиль: profile,
    активныеДаты: active,
    активныхДней: active.length,
    активные7: active.filter((d) => d > shift(today, -7)).length,
    браслет: {
      есть: true,
      обновлено: synced,
      последнийЗамер: synced,
      батарея: { процент: 71, заряжается: false, когда: synced },
      дни: band,
      сегодня: band.at(-1),
      свои: { покояНочь: list[0].rest, hrvНочь: list[0].hrv, сонМин: list[0].sleepLen },
      пульс: pulse,
      температура: 33.8,
      пульсСейчас: pulse.at(-1)?.hr ?? list[0].rest
    },
    панель: { today, days: history.slice(0, 14), history, profile, synced, battery: 71 },
    вес: { сейчас: w0, ряд, заНеделю: r2(w0.кг - ago(7)), заМесяц: r2(w0.кг - ago(30)), прогресс: (profile.стартВес - w0.кг) / (profile.стартВес - profile.цельВес) },
    питание: { блюда: list[0].meals, сегодня: list[0].meal, ср7: { ккал: ср("ккал"), белок: ср("белок") }, ряд: eaten.map((b) => b.meal).reverse(), серия },
    тренировки: { всего30: workouts.filter((x) => x.день > shift(today, -30)).length, неделя: workouts.filter((x) => x.день > shift(today, -7)).length, последние: workouts.slice(0, 10), история: workouts },
    шаги: list.map((b) => ({ день: b.d, шаги: b.steps, источник: "браслет" }))
  } };
}
const ИСТОЧНИКИ = [["Threads", "threads · шапка профиля", 0.3], ["Инстаграм", "Шапка профиля · Инстаграм", 0.24], ["Реклама", "Реклама · весенний набор", 0.2], ["Гайды", "гайд · свет", 0.1], ["без метки", "без метки", 0.16]];
function median(xs) {
  const a = xs.slice().sort((x, y) => x - y), i = a.length >> 1;
  return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2;
}
function pearson(rows) {
  if (rows.length < 7) return null;
  const mx = sum(rows.map((x) => x[0])) / rows.length, my = sum(rows.map((x) => x[1])) / rows.length;
  const c = sum(rows.map(([x, y]) => (x - mx) * (y - my))), d = Math.sqrt(sum(rows.map(([x]) => (x - mx) ** 2)) * sum(rows.map(([, y]) => (y - my) ** 2)));
  return d ? c / d : null;
}
function socials(today, now) {
  const n = 430, dates = Array.from({ length: n }, (_, i) => shift(today, i - n + 1));
  const mk = (d, i, id) => {
    const r = rng("пост" + id + "·" + i), tg = i % 2 === 0, text = TEXTS[i % TEXTS.length];
    const base = tg ? 430 : 1480, mult = { "Свет и полив": 1.35, "Начинающим": 1.2, "Уход": 1, "Балкон": 0.85, "Личное": 0.75 }[text[0]];
    const age = (Date.parse(today) - Date.parse(d)) / DAY, grown = Math.min(1, 0.42 + age * 0.22);
    const full = base * mult * (0.55 + r() * 0.9) * (r() < 0.09 ? 3.1 : 1) * (1 - age / 600), views = Math.round(full * grown);
    const at_ = at(d, hhmm(545 + Math.floor(r() * 560)));
    return {
      id,
      площадка: tg ? "telegram" : "threads",
      когда: at_,
      ссылка: null,
      тема: text[0],
      формат: text[1],
      текст: text[2],
      просмотры: views,
      реакции: Math.round(views * (tg ? 0.041 : 0.032) * (0.6 + r() * 0.8)),
      ответы: Math.round(views * (tg ? 6e-3 : 9e-3) * (0.4 + r() * 1.3)),
      репосты: Math.round(views * 4e-3 * (r() + 0.3)),
      full
    };
  };
  const all = [];
  for (let i = 0, ago = 0; ago < 180; i++) {
    all.push(mk(shift(today, -Math.floor(ago)), i, 500 - i));
    ago += i % 7 === 3 ? 2 : i % 3 === 1 ? 1 : 1.6;
  }
  const posts = all.filter((p) => p.когда <= now);
  const med = Object.fromEntries(["telegram", "threads"].map((k) => [k, median(posts.filter((p) => p.площадка === k).map((p) => p.full))]));
  for (const p of posts) {
    const hours = (now - p.когда) / 36e5, k = p.просмотры / (med[p.площадка] * Math.min(1, 0.42 + hours / 24 * 0.22));
    p.кМедиане = r2(k);
    p.оценка = k > 1.6 ? "взлёт" : k > 1.12 ? "выше обычного" : k < 0.7 ? "ниже обычного" : "в норме";
    p.замер = hours >= 72 ? "72 ч" : hours >= 24 ? "24 ч" : hours >= 6 ? "6 ч" : "1 ч";
    p.сутки = hours >= 24 ? { просмотры: Math.round(Math.min(p.просмотры, p.full * 0.64)), реакции: Math.round(p.реакции * 0.7), ответы: Math.round(p.ответы * 0.7) } : null;
  }
  const viewsBy = (k, d) => sum(all.filter((p) => p.площадка === k && dayOf(p.когда) === d).map((p) => p.full));
  const joins = dates.map((d, i) => {
    const r = rng("люди" + d), t = i / n, пришли = Math.round((1 + t * 4.6) * (0.45 + r() * 1.1) + viewsBy("telegram", d) / 330 + viewsBy("threads", d) / 900), ушли = Math.round(r() * 1.5 + t * 0.8);
    const источники = {};
    for (let j = 0; j < пришли; j++) {
      let x = r(), k = 0;
      while (x > ИСТОЧНИКИ[k][2] && k < 4) x -= ИСТОЧНИКИ[k++][2];
      источники[ИСТОЧНИКИ[k][0]] = (источники[ИСТОЧНИКИ[k][0]] || 0) + 1;
    }
    return { день: d, пришли, ушли, источники, th: Math.round((1.2 + t * 4) * (0.4 + r()) + viewsBy("threads", d) / 420), ig: Math.round((2 + t * 9) * (0.4 + r() * 1.1) - 1) };
  });
  const now_ = { telegram: 1684, threads: 2927, instagram: 2146 };
  const subs = [];
  for (let i = n - 1, x = { ...now_ }; i >= 0; i--) {
    subs[i] = { день: dates[i], ...x };
    x = { telegram: x.telegram - joins[i].пришли + joins[i].ушли, threads: x.threads - joins[i].th, instagram: x.instagram - joins[i].ig };
  }
  const talks = [];
  const recent = posts.filter((p) => p.когда > now - 90 * DAY);
  recent.forEach((p, i) => {
    const r = rng("реплики" + p.id), count = 1 + Math.floor(r() * 3);
    for (let j = 0; j < count; j++) {
      const [text, q] = COMMENTS[(p.id * 3 + j * 7) % COMMENTS.length], when = p.когда + Math.round(span(r, 0.3, 20) * 36e5) + j * 18e5;
      if (when > now) continue;
      const tg = p.площадка === "telegram", who = Math.floor(r() * r() * (tg ? PEOPLE.length : threadsOnly.length));
      talks.push({ ref: p.id * 10 + j, пост: p.id, площадка: p.площадка, когда: when, текст: text, вопрос: !!q, ...tg ? { key: "tg:" + PEOPLE[who].id, id: PEOPLE[who].id, имя: PEOPLE[who].имя, ник: PEOPLE[who].ник } : { key: "th:" + threadsOnly[who], id: null, имя: null, ник: threadsOnly[who] } });
    }
  });
  talks.sort((a, b) => b.когда - a.когда);
  let open = 0;
  for (const x of talks) {
    x.ждёт = x.когда > now - 30 * DAY && open < 5 && (x.вопрос || x.ref % 4 === 1);
    if (x.ждёт) open++;
  }
  talks.filter((x) => x.вопрос && !x.ждёт).forEach((x, i) => {
    x.ответ = { текст: REPLIES[i % REPLIES.length], когда: Math.min(now, x.когда + 2 * 36e5) };
  });
  const люди = PEOPLE.map((p, i) => {
    const r = rng("человек" + p.id), src = ИСТОЧНИКИ[Math.floor(r() * 5)][0], пришёл = at(shift(today, -Math.floor(2 + i * 2.7)), hhmm(600 + r() * 600));
    const reads = r() < 0.55, g = ["start", "light", "winter"][i % 3];
    return {
      ...p,
      вКанале: i % 11 === 9 ? false : true,
      пришёл,
      источник: src,
      ссылка: null,
      гайды: reads ? { [g]: { открытий: 1 + i % 3, глубина: 3 + i % 6, секунд: 140 + i * 17, файл: i % 4 === 0, поделился: i % 7 === 0 } } : {},
      источникГайда: reads ? ["channel", "threads", "insta", "ads"][i % 4] : null,
      привёл: i % 9 === 4 ? 2 : 0,
      читалС: reads ? пришёл - 12e5 : null,
      хочетСледующий: i % 5 === 0
    };
  });
  return { dates, posts, joins, subs, talks, люди, med, all };
}
export function world(state, now) {
  const today = dayOf(now);
  let F, B, S;
  const fin = () => F ??= finance(state, today, now), bod = () => B ??= body(today, now), soc = () => S ??= socials(today, now);
  const people = () => soc().люди.map((p) => {
    const c = state.crm["tg:" + p.id];
    return { ...p, метки: c?.tags || [], заметки: !!c?.notes.length };
  });
  const AUTO = { "tg:101|th:demo_anna.lugova": { уверенность: 0.93, почему: ["совпали имя и фамилия в нике"] } };
  const CAND = { "tg:110|th:demo_rostok": { уверенность: 0.64, почему: ["пришёл в канал через час после ответа в Threads"] }, "tg:117|th:demo_podokonnik": { уверенность: 0.58, почему: ["похожая подпись в профиле"] } };
  const pairs = { ...AUTO, ...CAND };
  const matches = () => {
    const row = ([k, v]) => {
      const [tg, th] = k.split("|"), p = PEOPLE.find((x) => "tg:" + x.id === tg);
      return { tg, th, имя: p.имя, никTg: p.ник, никTh: th.slice(3), ...v };
    };
    const list = (set, yes) => Object.entries(set).filter(([k]) => yes ? state.matches[k] !== false : state.matches[k] === void 0).map(row);
    return { кандидаты: list(CAND, false), авто: list(AUTO, true) };
  };
  const links = (key) => {
    const keys = /* @__PURE__ */ new Set([...Object.keys(AUTO), ...Object.keys(state.matches).filter((k) => state.matches[k])]);
    return [...keys].filter((k) => k.split("|").includes(key) && state.matches[k] !== false).map((k) => ({ ключ: k.split("|").find((x) => x !== key), авто: k in AUTO && state.matches[k] === void 0, уверенность: pairs[k]?.уверенность ?? 1, почему: pairs[k]?.почему || [] }));
  };
  const inbox = () => soc().talks.filter((x) => x.ждёт && !state.answered.includes((x.площадка === "telegram" ? "tg" : "th") + ":" + x.ref)).sort((a, b) => b.вопрос - a.вопрос || b.когда - a.когда).map((x) => ({ вид: x.площадка === "telegram" ? "tg" : "th", ref: x.ref, ключ: x.key, имя: x.имя, ник: x.ник, где: x.площадка === "telegram" ? "Группа Telegram" : "Threads", когда: x.когда, вопрос: x.вопрос, текст: x.текст, ссылка: null, пост: x.пост }));
  const events = () => {
    const e = (n, title, calendar, a, b) => {
      const d = shift(today, n);
      return { kind: "events", title, calendar, start: d + "T" + a, end: d + "T" + b, allDay: false, date: d, time: a };
    };
    const week = [["Обед с сестрой", "Личное", "13:30", "14:30"], ["Созвон со студией", "Работа", "12:00", "12:45"], ["Бассейн", "Спорт", "08:10", "09:00"], ["Встреча у заказчика", "Работа", "16:00", "17:00"]];
    return [
      e(0, "Созвон по эскизу террасы", "Работа", "10:00", "10:45"),
      e(0, "Обед с сестрой", "Личное", "13:30", "14:30"),
      e(0, "Мастер-класс по черенкованию", "Личное", "19:00", "20:30"),
      ...Array.from({ length: 6 }, (_, i) => e(i + 1, ...week[(i + 1) % 4]))
    ];
  };
  const m = {
    fin: () => fin().api,
    ops({ q, month, b, cat }) {
      const f = fin(), s = (q || "").toLowerCase().trim();
      return f.view.filter((o) => (!month || o.день.startsWith(month)) && (!cat || o.категория === cat) && (!b || f.M.корзина(o.inAcc) === b || f.M.корзина(o.outAcc) === b) && (!s || [o.кто, o.категория, o.коммент, o.из, o.в].some((v) => String(v || "").toLowerCase().includes(s)))).slice(0, 300);
    },
    account(id) {
      const f = fin(), a = f.счета.find((x) => x.id === id);
      if (!a) return { ошибка: "Нет такого счёта" };
      return { ...a, ряд: f.M.dates.map((д, i) => ({ д, в: f.M.series[id][i] })), операции: f.view.filter((o) => o.inAcc === id || o.outAcc === id).slice(0, 60) };
    },
    health: () => bod().api,
    pulse: (d) => {
      const b = bod().list.find((x) => x.d === d);
      return b ? pulseOf(b, today, now) : null;
    },
    healthDay(d) {
      const b = bod().list.find((x) => x.d === d);
      if (!b || !b.meals.length && b.weight == null) return { ошибка: "За этот день записей нет" };
      const t = b.meal;
      return {
        date: d,
        weight: b.weight,
        steps: b.steps,
        meals: b.meals,
        totals: t ? { kcal: t.ккал, protein: t.белок, fat: t.жиры, carbs: t.углеводы } : {},
        workout: b.w?.[0] || null,
        notes: b.recovery > 78 ? "Выспался, весь день бодрый." : b.recovery < 48 ? "Лёг поздно, вечером решил отдохнуть." : null
      };
    },
    calendar() {
      const items = events();
      return {
        day: today,
        reminders: { at: now - 6 * 6e4, exchange: true, unified: true, conflicts: 0, skipped: 0, items: [] },
        events: { at: now - 6 * 6e4, items, window: { from: today + "T00:00", until: shift(today, 8) + "T00:00" } },
        today: items.filter((x) => x.date === today)
      };
    },
    briefs() {
      const out = [], f = fin(), b = bod(), s = soc();
      for (let i = 0; i < 7; i++) for (const hour of [22, 10]) {
        const d = shift(today, -i), when = at(d, hour + ":00");
        if (when > now) continue;
        const x = b.list[i], i0 = s.dates.indexOf(d), j = s.joins[i0], day = f.M.days.find((z) => z.день === d);
        out.push({ hour, at: when, lines: hour === 10 ? [
          "Сон " + Math.floor(x.sleepLen / 60) + " ч " + x.sleepLen % 60 + " мин, восстановление " + x.recovery + "%.",
          x.recovery > 66 ? "Хороший день для тренировки." : "Лучше обойтись без рекордов."
        ] : [
          "Прошёл " + x.steps.toLocaleString("ru-RU") + " шагов, съел " + (x.meal ? x.meal.ккал.toLocaleString("ru-RU") + " ккал." : "— дневник пустой."),
          "В канал пришли " + j.пришли + ", ушли " + j.ушли + ".",
          day.расход ? "Расходы дня записаны, операций · " + f.view.filter((o) => o.день === d && o.вид === "расход").length + "." : "День без трат."
        ] });
      }
      return out;
    },
    me() {
      const f = fin(), b = bod(), s = soc(), dates = f.M.dates;
      const idx = new Map(s.dates.map((d, i) => [d, i]));
      const avg = /* @__PURE__ */ new Map();
      const доход = dates.map((d) => {
        const k = d.slice(0, 7);
        if (!avg.has(k)) {
          const xs = f.поМесяцам.filter((x2) => x2.месяц < k).slice(-3);
          avg.set(k, xs.length === 3 ? sum(xs.map((x2) => x2.всегоДоход)) / 3 : null);
        }
        return avg.get(k);
      });
      const aud = dates.map((d) => {
        const x2 = s.subs[idx.get(d)];
        return x2 ? x2.telegram + x2.threads + x2.instagram : null;
      });
      const span_ = dates.length, act = new Set(b.active);
      let care = 0;
      const здоровье = dates.map((d, i) => {
        const known = i >= span_ - 150;
        return care += known ? +act.has(d) : +(rng("забота" + d)() < 0.62);
      });
      const связи = dates.map((d, i) => Math.round(38 + 148 * (i / span_) ** 1.35));
      const rows = [
        ["капитал", "Капитал", 1e5, "₽", true, "#/fin", f.M.days.map((x2) => x2.всего)],
        ["доход", "Доход", 5e4, "₽/мес", true, "#/fin/flow", доход],
        ["аудитория", "Аудитория", 100, "подп.", false, "#/social", aud],
        ["связи", "Связи", 10, "чел.", false, "#/people", связи],
        ["здоровье", "Здоровье", 10, "дн.", false, "#/health", здоровье]
      ];
      const stats = rows.map(([id, имя, первая, ед, деньги, куда, values]) => ({ id, имя, ед, деньги, куда, первая, значение: values.at(-1), ...уровень(values.at(-1), первая), values }));
      const now_ = Object.fromEntries(stats.map((x2) => [x2.id, x2.значение]));
      const хар = stats.map(({ values, ...x2 }) => {
        const old = values.at(-8);
        return { ...x2, ряд: values.slice(-31), заНеделю: x2.значение - old, ростУровня: x2.уровень - уровень(old, x2.первая).уровень };
      });
      const total = totalLevel(хар.map((h) => ({ level: h, gain: h.ростУровня })));
      const wait = inbox().length, pend = matches().кандидаты.length, posted = new Set(s.posts.map((p) => dayOf(p.когда)));
      const todayPosts = s.posts.filter((p) => dayOf(p.когда) === today).length;
      const задания = [
        { id: "входящие", имя: wait ? "Ответить людям: " + wait : "Всем ответил", готово: !wait, куда: "#/inbox" },
        { id: "пост", имя: todayPosts ? "Пост сегодня есть (" + todayPosts + ")" : "Выложить пост", готово: !!todayPosts, куда: "#/telegram" },
        { id: "совпадения", имя: pend ? "Проверить совпадения: " + pend : "Совпадения проверены", готово: !pend, куда: "#/matches" },
        { id: "платежи", имя: "Плановые платежи скоро: " + f.api.планы.filter((p) => p.сумма < 0 && p.день <= shift(today, 7)).length, готово: false, куда: "#/fin/budget" }
      ];
      let run = 0;
      for (let i = 0; i < 30; i++) {
        if (posted.has(shift(today, -i))) run++;
        else if (i) break;
      }
      const x = b.list[0];
      return {
        серия: { дней: run, неделя: Array.from({ length: 7 }, (_, i) => {
          const d = shift(today, i - 6);
          return { день: d, б: ["пн", "вт", "ср", "чт", "пт", "сб", "вс"][weekday(d)], есть: posted.has(d) };
        }) },
        здоровье: {
          вес: b.w0.кг,
          день: { цельВес: b.profile.цельВес, датаВеса: b.w0.день, шаги: x.steps, ккал: x.meal?.ккал ?? null, цельШагов: b.profile.шаги, цельКкал: b.profile.ккал },
          браслет: { сон: x.сон.всего, предварительно: false, восстановление: x.recovery, обновлено: now - 7 * 6e4 }
        },
        уровень: total.level,
        доляУровня: total.fraction,
        ростЗаНеделю: total.gain,
        панель: { dates, rates: f.M.rates, earnings: f.M.days.map((z) => z.заработано), posts: s.posts.map((p) => dayOf(p.когда)), stats },
        характеристики: хар,
        цели: state.goals.map((g) => ({ ...g, сейчас: now_[g.метрика] ?? null, прогресс: now_[g.метрика] != null ? Math.max(0, Math.min(1, now_[g.метрика] / g.цель)) : null })),
        задания,
        выполнено: задания.filter((t) => t.готово).length,
        совпадений: pend
      };
    },
    social(days) {
      const s = soc(), from = shift(today, -days), inside = (x) => x.день > from;
      const поДням = s.joins.filter(inside).map(({ день, пришли, ушли, источники }) => ({ день, пришли, ушли, источники }));
      const totals = (xs) => {
        const g = {};
        for (const x of xs) for (const [k, v] of Object.entries(x.источники)) g[k] = (g[k] || 0) + v;
        return g;
      };
      const all = totals(s.joins.slice(-120)), ads = totals(поДням).Реклама || 0;
      const creative = (name, k, conv) => {
        const p = Math.round(ads * k);
        return { креатив: name, переходов: Math.round(p / conv), подписались: p, отписались: Math.round(p * 0.11), читалиГайд: Math.round(p * 0.42), объявления: [] };
      };
      const креативы = [creative("Видео · балкон за день", 0.55, 0.34), creative("Фото · полки", 0.3, 0.27)];
      const rest = ads - sum(креативы.map((c) => c.подписались));
      креативы.push({ креатив: "Карточки · пять растений", переходов: Math.round(rest / 0.19), подписались: rest, отписались: Math.round(rest * 0.14), читалиГайд: Math.round(rest * 0.3), объявления: [] });
      const tot = (k) => sum(креативы.map((c) => c[k]));
      const go = (ссылка, источник, k, conv, гайд) => {
        const n = Math.round((totals(поДням)[источник] || 0) * k);
        return { ссылка, источник, переходов: Math.round(n / conv), подписались: n, гайд, приложения: {} };
      };
      const guides = [["start", 214, 9, 0.58], ["light", 163, 7, 0.66], ["winter", 97, 8, 0.51]].map(([гайд, людей, разделов, end], g) => ({
        гайд,
        людей,
        открытий: Math.round(людей * 1.4),
        разделов,
        дочитали: Math.round(людей * end),
        файл: Math.round(людей * 0.31),
        подписка: Math.round(людей * 0.22),
        поделились: Math.round(людей * 0.07),
        вКанал: Math.round(людей * 0.36),
        медианаСекунд: 184 + g * 37,
        дошли: Array.from({ length: разделов }, (_, i) => Math.round(людей * (1 - (1 - end) * (i / (разделов - 1)) ** 0.8))),
        источники: { channel: Math.round(людей * 0.4), threads: Math.round(людей * 0.24), insta: Math.round(людей * 0.2), ads: людей - Math.round(людей * 0.4) - Math.round(людей * 0.24) - Math.round(людей * 0.2) }
      }));
      const readers = sum(guides.map((g) => g.людей)) - 61, by = { channel: 0.4, threads: 0.24, insta: 0.2, ads: 0.16 };
      const поИсточникам = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(readers * v)]));
      поИсточникам.ads = readers - поИсточникам.channel - поИсточникам.threads - поИсточникам.insta;
      const signed = Object.fromEntries(Object.entries(поИсточникам).map(([k, v], i) => [k, Math.round(v * [0.62, 0.38, 0.33, 0.29][i])]));
      const foreign = (n, off) => Array.from({ length: n }, (_, i) => {
        const r = rng("чужой" + (i + off)), v = Math.round(40 + r() * r() * 900);
        return { id: "c" + (i + off), когда: now - (i + off) * 2.3 * DAY - r() * 4e7, ссылка: null, текст: FOREIGN[(i + off) % FOREIGN.length], просмотры: v, реакции: Math.round(v * 0.03), ответы: Math.round(v * 4e-3) };
      });
      const cnt = Math.floor(days / 2.3), mine = foreign(cnt, 0), old = foreign(cnt, cnt);
      const динамика = ["telegram", "threads", "instagram"].map((key) => {
        const pairs2 = s.joins.filter(inside).map((x, i) => [key === "instagram" ? 300 + x.ig * 70 * (0.5 + rng("иг" + x.день)()) : sum(s.all.filter((p) => p.площадка === key && dayOf(p.когда) === x.день).map((p) => p.full)), key === "telegram" ? x.пришли - x.ушли : key === "threads" ? x.th : x.ig, x.день]).filter((p) => p[0] > 0);
        const peak = pairs2.slice().sort((a, b) => b[0] - a[0])[0];
        return { key, days, n: pairs2.length, r: pearson(pairs2), withoutPeak: pearson(pairs2.filter((p) => p !== peak)), peak: peak?.[2] };
      });
      const поЛинку = {};
      for (const [k, l] of ИСТОЧНИКИ) if (all[k]) поЛинку[l] = all[k];
      return {
        собрано: now - 3 * 6e4,
        дней: days,
        подписчики: s.subs.filter((x) => x.день >= from),
        прошлыеПодписчики: s.subs.filter((x) => x.день >= shift(from, -days) && x.день <= from),
        вступления: { поДням, поИсточникам: all, поСсылкам: поЛинку },
        переходы: [go("Профиль", "Инстаграм", 0.6, 0.31, 9), go("Рилс про полки", "Инстаграм", 0.3, 0.22, 5), go("Threads · шапка", "Threads", 0.8, 0.36, 14)],
        клики: s.joins.filter(inside).map((x) => ({ день: x.день, клики: Math.round((x.источники.Threads || 0) * 2.6 + 1) })),
        гайды: { гайды: guides, привёл: {}, выгружено: now, читатели: {
          всего: readers,
          хотятСледующий: 96,
          подписались: sum(Object.values(signed)),
          поИсточникам,
          подписалисьПоИсточникам: signed,
          поДням: Array.from({ length: 45 }, (_, i) => ({ день: shift(today, i - 44), читателей: Math.round(4 + rng("чит" + shift(today, i - 44))() * 9) }))
        } },
        реклама: {
          взято: now,
          ссылки: ads ? [{ linkID: "demo", имя: "Весенний набор", переходов: tot("переходов"), подписались: ads, отписались: tot("отписались"), читалиГайд: tot("читалиГайд"), креативы }] : [],
          поДням: поДням.map((x) => {
            const p = x.источники.Реклама || 0;
            return { день: x.день, подписались: p, переходов: Math.round(p * 3.3 + 1) };
          })
        },
        люди: [...people(), ...threadsOnly.map((ник) => ({ ник, ответовThreads: s.talks.filter((t) => t.ник === ник).length, метки: state.crm["th:" + ник]?.tags || [] })).filter((x) => x.ответовThreads)],
        динамика,
        комментарии: { обновлено: now, всего: mine.length, замеров: mine.length, просмотры: sum(mine.map((x) => x.просмотры)), список: mine, прошлые: { всего: old.length, замеров: old.length, просмотры: sum(old.map((x) => x.просмотры)) } }
      };
    },
    posts(days) {
      const s = soc(), a = now - days * DAY, b = a - days * DAY, clean = ({ full, ...p }) => p;
      return { текущие: s.posts.filter((p) => p.когда > a).map(clean), предыдущие: s.posts.filter((p) => p.когда <= a && p.когда > b).map(clean) };
    },
    post(id) {
      const s = soc(), p = s.posts.find((x) => x.id === id);
      if (!p) return { ошибка: "Такой публикации в демо нет" };
      const hours = (now - p.когда) / 36e5, steps = [["1 ч", 1, 0.16], ["3 ч", 3, 0.29], ["6 ч", 6, 0.41], ["24 ч", 24, 0.64], ["48 ч", 48, 0.86], ["72 ч", 72, 1]].filter((x) => x[1] <= hours);
      const замеры = (steps.length ? steps : [["сейчас", 0, 1]]).map(([когда, , k], i, a) => {
        const v = (x) => Math.round(x * (i === a.length - 1 ? 1 : k / a.at(-1)[2]));
        return { когда, просмотры: v(p.просмотры), реакции: v(p.реакции), ответы: v(p.ответы), репосты: v(p.репосты) };
      });
      const j = s.joins.find((x) => x.день === dayOf(p.когда)), talks = s.talks.filter((x) => x.пост === id);
      const комментарии = talks.flatMap((x) => [{ id: x.id, имя: x.имя, ник: x.ник, когда: x.когда, текст: x.текст, свой: false }, ...x.ответ ? [{ свой: true, ...x.ответ }] : []]).sort((a, b) => a.когда - b.когда);
      return {
        id,
        площадка: p.площадка,
        ссылка: null,
        когда: p.когда,
        день: dayOf(p.когда),
        текст: p.текст,
        рубрика: p.тема,
        формат: p.формат,
        замеры,
        база: { median_views: Math.round(s.med[p.площадка]) },
        оценка: { итог: hours >= 72 ? p.оценка : null, кМедиане: hours >= 72 ? p.кМедиане : null, сейчас: p.оценка, сейчасКМедиане: p.кМедиане, уверенность: hours > 24 ? "средняя уверенность" : "рано судить" },
        комментарии,
        подпискиЗаСутки: { всего: j.пришли, поИсточникам: j.источники }
      };
    },
    activity(days) {
      const g = /* @__PURE__ */ new Map();
      for (const x of soc().talks) {
        if (x.когда < now - days * DAY) continue;
        const a = g.get(x.key);
        if (a) {
          a.сообщений++;
          continue;
        }
        g.set(x.key, { площадка: x.площадка, id: x.id, ник: x.ник, имя: x.имя, когда: x.когда, последнее: x.текст, пост: x.пост, сообщений: 1 });
      }
      return [...g.values()];
    },
    discussion(days, offset) {
      const rows = soc().talks.filter((x) => x.площадка === "telegram" && x.когда > now - days * DAY).flatMap((x) => [{ автор: x.id, имя: x.имя, свой: false, пост: x.пост, когда: x.когда, текст: x.текст }, ...x.ответ ? [{ свой: true, имя: "ты", автор: 0, пост: x.пост, ...x.ответ }] : []]).sort((a, b) => b.когда - a.когда);
      return { всего: rows.length, сообщения: rows.slice(offset, offset + 10) };
    },
    inbox,
    matches,
    links,
    person(key) {
      const s = soc(), id = key.slice(3), tg = key.startsWith("tg:"), p = tg ? s.люди.find((x) => x.id === +id) : threadsOnly.includes(id) ? { ник: id, имя: null } : null;
      if (!p) return null;
      const talks = s.talks.filter((x) => x.key === key).slice().reverse(), guide = Object.keys(p.гайды || {})[0];
      const события = tg ? [
        ...p.читалС ? [{ когда: p.читалС, вид: "открыл гайд", где: { start: "Первые растения", light: "Свет дома", winter: "Зимовка на балконе" }[guide] }] : [],
        { когда: p.пришёл, вид: "подписался на канал", где: p.источник },
        ...p.вКанале === false ? [{ когда: p.пришёл + 9 * DAY, вид: "ушёл из канала", где: "" }] : []
      ] : [];
      const linked = links(key).flatMap((l) => s.talks.filter((x) => x.key === l.ключ));
      const mine = tg ? talks : [], theirs = (tg ? linked : talks).slice().sort((a, b) => a.когда - b.когда);
      for (const x of [...talks]) события.push({ когда: x.когда, вид: x.площадка === "telegram" ? "написал в группе" : "ответил в Threads", где: "к посту", пост: x.пост });
      события.sort((a, b) => a.когда - b.когда);
      return {
        id: tg ? +id : null,
        ник: p.ник,
        имя: p.имя,
        реклама: p.источник === "Реклама" ? { ссылка: "Весенний набор", креатив: "Видео · балкон за день" } : null,
        гайды: p.гайды || {},
        интересы: [],
        события,
        сообщения: mine.map((x) => ({ когда: x.когда, текст: x.текст, пост: x.пост })),
        комментарии: theirs.map((x) => ({ площадка: "threads", когда: x.когда, текст: x.текст, пост: x.пост })),
        перейти: null
      };
    },
    morning() {
      const s = soc(), d = shift(today, -1), i = s.dates.indexOf(d);
      const views = (k, x) => Math.round(sum(s.all.filter((p) => p.площадка === k).map((p) => {
        const a = (Date.parse(x) - Date.parse(dayOf(p.когда))) / DAY;
        return a < 0 || a > 6 ? 0 : p.full * [0.62, 0.2, 0.08, 0.05, 0.03, 0.01, 0.01][a];
      })));
      const row = (key, name, goal) => {
        const value = s.subs[i][key], w = value - s.subs[i - 7][key], left = Math.max(1, (Date.parse(shift(today.slice(0, 7) + "-28", 4).slice(0, 7) + "-01") - Date.parse(d)) / DAY - 1);
        return {
          key,
          name,
          values: s.subs.slice(i - 13, i + 1).map((x) => x[key]),
          value,
          change: value - s.subs[i - 1][key],
          week: w,
          goal: { target: goal, progress: value / goal, pace: Math.ceil((goal - value) / 90) },
          estimate: Math.round(value + w / 7 * left),
          views: views(key, d),
          viewChange: views(key, d) - views(key, shift(d, -1)),
          ...key === "threads" ? { commentViews: 312, newComments: 2 } : {}
        };
      };
      const rows = [row("telegram", "Telegram", 2e3), row("threads", "Threads", 3500)];
      let streak = 0;
      while (s.joins[i - streak].пришли > s.joins[i - streak].ушли) streak++;
      const top = s.posts.filter((p) => p.когда < at(today, "00:00")).slice(0, 6).map((p) => ({ platform: p.площадка, id: String(p.id), url: "", publishedAt: p.когда, old: false, delta: Math.round(p.full * (dayOf(p.когда) === d ? 0.6 : 0.18)), title: p.текст.split("\n")[0].slice(0, 80) })).sort((a, b) => b.delta - a.delta).slice(0, 3);
      const idea = (площадка, формат, тема, комментарий, гипотеза, n) => ({ day: shift(today, -n), площадка, формат, тема, комментарий, гипотеза, срок: at(shift(today, 3 - n), "20:00"), база: { 24: Math.round(s.med[площадка] * 0.64), 72: Math.round(s.med[площадка]) }, решение: null, ...state.ideas[shift(today, -n)] });
      const src = s.joins[i].источники, ig = this.instagram().daily;
      return {
        date: d,
        since: null,
        rows,
        total: sum(rows.map((r) => r.change)),
        views: sum(rows.map((r) => r.views)),
        posts: s.posts.filter((p) => dayOf(p.когда) === d).length,
        streak,
        top,
        instagramDay: ig,
        attribution: { реклама: src.Реклама || 0, органика: (src.Threads || 0) + (src.Инстаграм || 0) + (src.Гайды || 0), неизвестно: src["без метки"] || 0 },
        campaigns: this.social(30).реклама.ссылки.map((c) => ({ имя: c.имя, переходов: c.переходов, подписались: c.подписались, читалиГайд: c.читалиГайд, дочитали: Math.round(c.читалиГайд * 0.6), цена: null })),
        weekly: [],
        updated: [],
        evidence: null,
        ideas: [idea("threads", "Короткий пост", "Окно на север: кто там выживет", "Возьми три фото с подоконника и одно правило на каждое.", "Посты про свет читают в полтора раза чаще обычного", 0)].filter((x) => x.решение !== "отклонено")
      };
    },
    instagram() {
      const s = soc(), d = shift(today, -1), i = s.dates.indexOf(d), r = rng("инста" + d), v = Math.round(1900 + r() * 1400);
      const posts = [["Reels", "Полки на балконе за выходные", 18400, 45], ["Reels", "Как я поливаю в отпуске", 11250, 38], ["Фото", "Гиппеаструм расцвёл", 4210, null], ["Reels", "Мята против мороза", 7630, 22], ["Сторис", "Опрос: что посадить весной", 1180, null], ["Фото", "Утро на балконе", 2960, null]].map(([kind, title, views, sec], k) => ({
        kind,
        title,
        when: shift(today, -2 - k * 4) + " " + hhmm(610 + k * 67),
        views,
        reach: Math.round(views * 0.81),
        interactions: Math.round(views * 0.062),
        likes: Math.round(views * 0.047),
        comments: kind === "Сторис" ? null : Math.round(views * 4e-3),
        shares: Math.round(views * 6e-3),
        saves: kind === "Сторис" ? null : Math.round(views * 9e-3),
        clicks: null,
        replies: kind === "Сторис" ? 14 : null,
        follows: kind === "Сторис" ? null : Math.round(views * 18e-4),
        watch: sec ? Math.round(views * sec * 0.31) : null,
        average: sec ? Math.round(sec * 0.31) : null,
        delta: Math.round(views * 0.07 / (k + 1))
      }));
      const sub = s.subs[i].instagram;
      return {
        at: now - 5 * 36e5,
        followers: s.subs.at(-1).instagram,
        views: 71300,
        viewers: 28640,
        interactions: 4180,
        visits: 1920,
        clicks: 214,
        daily: { date: d, viewChange: Math.round((r() - 0.35) * 600), at: at(today, "08:30") < now ? at(today, "08:30") : now - 6e4, early: false, views: v, reach: Math.round(v * 0.78), interactions: Math.round(v * 0.06), linkClicks: 9, visits: Math.round(v * 0.034), follows: Math.max(0, s.joins[i].ig) + 3, followers: sub, values: s.subs.slice(i - 13, i + 1).map((x) => x.instagram), change: sub - s.subs[i - 1].instagram },
        insights: {
          posts,
          leaders: posts.filter((p) => p.kind === "Reels").slice(0, 3),
          postsAt: now - 5 * 36e5,
          peopleAt: now - 5 * 36e5,
          from: now - 29 * 36e5,
          people: {
            women: 63.5,
            men: 36.5,
            ages: [["25–34", 41.2], ["35–44", 27.6], ["18–24", 17.9], ["45–54", 9.4], ["55+", 3.9]].map(([label, value]) => ({ label, value })),
            cities: [["Москва", 18.3], ["Санкт-Петербург", 11.6], ["Казань", 4.1], ["Екатеринбург", 3.7]].map(([label, value]) => ({ label, value })),
            countries: [["Россия", 86.4], ["Казахстан", 4.8], ["Беларусь", 3.9]].map(([label, value]) => ({ label, value }))
          }
        }
      };
    },
    instagramInbox() {
      const row = (id, nick, kind, text, h, answered = false) => ({ id, nick: "demo_" + nick, kind, text, at: now - h * 36e5, answered });
      return { status: "ok", missing: [], failed: [], rows: [row("a", "olya.green", "direct", "Здравствуйте! Берёте заказы на озеленение офиса?", 5), row("b", "misha_pots", "comment", "Какая глубина у ящиков?", 19), row("c", "terrasa.life", "direct", "Спасибо за совет, базилик ожил", 43, true), row("a", "olya.green", "comment", "Полки супер", 70, true)] };
    }
  };
  return m;
}
