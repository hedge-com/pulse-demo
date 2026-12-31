import { weekly } from "./overview-tools.js";
import { training } from "./training.js";
import { insights, reference, bindZones, coverage } from "./health-insights.js";
import { periodRange, previousRange } from "./periods.js";
import { lineChart } from "./charts.js";
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const fmt = (n, k = 0) => Number.isFinite(n) ? n.toLocaleString("ru-RU", { maximumFractionDigits: k }) : "—";
export const date = (d, month = "short") => (/* @__PURE__ */ new Date(d + "T12:00Z")).toLocaleDateString("ru-RU", { day: "numeric", month, timeZone: "UTC" });
const time = (t) => new Date(t).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
const progress = (v, m) => Number.isFinite(v) && m > 0 ? Math.round(v / m * 100) : null;
export const bar = (v, m) => '<div class="pd-bar"><i style="width:' + Math.min(100, Math.max(0, progress(v, m) ?? 0)) + '%"></i></div>';
const dur = (s) => s == null ? "—" : Math.floor(Math.round(s / 60) / 60) + ":" + String(Math.round(s / 60) % 60).padStart(2, "0");
const unit = (v, u, k = 0) => v == null ? "—" : fmt(v, k) + " " + u;
const gap = (v, m, u = "") => v == null ? "Нет данных" : !m ? "Цель не задана" : v === m ? "Цель достигнута" : (v > m ? "Сверх плана " : "Осталось ") + fmt(Math.abs(m - v)) + u;
const title = (t, sub = "") => '<div class="pd-top"><h2>' + t + "</h2><small>" + sub + "</small></div>";
const row = (k, v, sub = "") => '<div class="well-row"><span>' + k + (sub ? "<small>" + sub + "</small>" : "") + "</span><b>" + v + "</b></div>";
export function gauge(key, v, max, content) {
  const p = progress(v, max);
  let tone = "accent";
  if (p != null) {
    if (key === "recovery") tone = p >= 67 ? "good" : p >= 34 ? "mid" : "low";
    if (key === "steps" || key === "sleep") tone = p >= 85 ? "good" : p >= 70 ? "mid" : "low";
    if (key === "food") tone = v > max ? "low" : p >= 90 ? "mid" : "accent";
    if (key === "strain") tone = "strain";
  }
  return `<span class="meter ${tone}"><svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21.5"/>${p > 0 ? `<circle cx="24" cy="24" r="21.5" pathLength="100" stroke-dasharray="${Math.min(100, p)} 100"/>` : ""}</svg>
        <b>${content ?? (p == null ? "—" : p + "%")}</b></span>`;
}
function homeHint(key, value, goal) {
  if (value == null) return key === "food" ? "Питание не записано" : "Нет замера";
  if (!(goal > 0)) return "Нет цели";
  const diff = key === "sleep" ? Math.round((value - goal) / 60) : Math.round(value - goal);
  if (!diff) return "Цель достигнута";
  const n = Math.abs(diff);
  const stepUnit = n % 100 >= 11 && n % 100 <= 14 ? "шагов" : n % 10 === 1 ? "шаг" : n % 10 >= 2 && n % 10 <= 4 ? "шага" : "шагов";
  const amount = key === "sleep" ? [Math.floor(n / 60) ? Math.floor(n / 60) + " ч" : "", n % 60 ? n % 60 + " мин" : ""].filter(Boolean).join(" ") : fmt(n) + (key === "food" ? " ккал" : " " + stepUnit);
  const caption = key === "sleep" ? diff < 0 ? "До цели" : "Сверх цели" : diff < 0 ? "Осталось" : key === "food" ? "Сверх плана" : "Сверх цели";
  const tone = diff <= 0 ? "neutral" : key === "food" ? "down" : key === "steps" ? "up" : "neutral";
  return `${caption} <b class="move-${tone}">${diff > 0 ? "+" : ""}${amount}</b>`;
}
export function homeHealth(panel) {
  if (!panel?.день && !panel?.браслет) return '<a href="#/health">Здоровье · Нет данных →</a>';
  const { сон: sleep, предварительно: preliminary } = panel.браслет || {};
  const { шаги: steps, ккал, цельКкал, цельШагов } = panel.день || {};
  return title('<a href="#/health">Здоровье</a>', "Сегодня") + '<div class="pulse-mini">' + [
    ["sleep", "Сон", sleep, 28800, dur(sleep) + (sleep != null && preliminary ? "*" : "")],
    ["food", "Калории", ккал, цельКкал, fmt(ккал)],
    ["steps", "Шаги", steps, цельШагов, fmt(steps)]
  ].map(([key, name, v, m, label]) => `<a href="#/health">
            <span class="pulse-reading">${gauge(key, v, m)}<span><small>${name}</small><strong>${label}</strong></span></span>
            <small class="pulse-hint">${homeHint(key, v, m)}</small>
        </a>`).join("") + "</div>" + (sleep != null && preliminary ? "<small> * Сон предварительно</small>" : "") + (panel.вес != null ? '<a class="well-row" href="#/health"><span>Вес · ' + unit(panel.вес, "кг", 1) + (panel.день?.датаВеса ? "<small>" + date(panel.день.датаВеса) + "</small>" : "") + "</span><b>" + remaining(panel.вес, panel.день?.цельВес) + " ›</b></a>" : "");
}
function meals(items) {
  const groups = /* @__PURE__ */ new Map();
  items.forEach((m, i) => {
    const id = m.time ? m.time + ":" + m.mealType : i;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(m);
  });
  return Array.from(groups.values(), (rows) => {
    const m = rows[0], title2 = m.mealType || "Приём пищи";
    const total = (key) => rows.every((x) => Number.isFinite(x[key])) ? rows.reduce((s, x) => s + x[key], 0) : null;
    return `<details class="pd-meal"><summary><span>${esc(m.time)}</span><div><b>${esc(title2)}</b>
            <small>${esc(rows.map((x) => x.name).join(" · "))}</small></div><b>${fmt(total("kcal"))} <small>ккал</small></b></summary>
            <small class="meal-total">Белок ${unit(total("protein"), "г", 1)} · жиры ${unit(total("fat"), "г", 1)} · углеводы ${unit(total("carbs"), "г", 1)}</small>
            ${rows.map((x) => `<div class="pd-dish"><span>${esc(x.name)}<small>Б ${fmt(x.protein, 1)} · Ж ${fmt(x.fat, 1)} · У ${fmt(x.carbs, 1)} г</small></span><b>${fmt(x.kcal)} ккал</b></div>`).join("")}</details>`;
  }).join("") || '<p class="dc-muted">За этот день блюд в дневнике пока нет.</p>';
}
const selected = { span: 7, page: "today", key: null, reading: "sleep", expanded: false, open: /* @__PURE__ */ new Set() };
export function resetHealth() {
  selected.page = "today";
  selected.key = selected.range = selected.period = null;
  selected.reading = "sleep";
  selected.expanded = selected.foodOpen = false;
}
const tabs = (key, values, active) => '<div class="pulse-tabs">' + values.map(([id, name]) => `<button data-${key}="${id}" aria-pressed="${id === active}">${name}</button>`).join("") + "</div>";
const stages = ["wake", "rem", "light", "deep", "unobserved"];
const stageNames = ["Бодрствование", "REM", "Лёгкий", "Глубокий", "Нет замера"];
function sleepDelta(seconds) {
  const m = Math.round(Math.abs(seconds) / 60);
  return [m >= 60 ? Math.floor(m / 60) + " ч" : "", m % 60 || !m ? m % 60 + " мин" : ""].filter(Boolean).join(" ");
}
export function sleepPhases(s) {
  const total = s.всего ?? s.глубокий + s.rem + s.лёгкий;
  return [3, 1, 2, 0].map((i) => {
    const sec = [s.бодр, s.rem, s.лёгкий, s.глубокий][i];
    if (!Number.isFinite(sec)) return "";
    const percent = i && total > 0 ? Math.round(sec / total * 100) : null;
    return `<div class="sleep-phase"><span><i class="stage-${i}"></i>${stageNames[i]}</span><b>${dur(sec)}</b>
            <small>${percent == null ? "" : percent + "%"}</small>
            ${percent == null ? "" : `<div><i class="stage-${i}" style="width:${Math.min(100, percent)}%"></i></div>`}</div>`;
  }).join("") || "<small>Фазы сна за эту ночь недоступны.</small>";
}
function periodTrend(history, range, key, label = "Сон", suffix = "ч", get = (d) => d.preliminary || !Number.isFinite(d.sleep) ? null : d.sleep / 3600) {
  const finite = Number.isFinite;
  const sleep = suffix === "ч";
  const summary = ([start, end]) => {
    const rows = history.filter((x) => x.key >= start && x.key <= end).reverse();
    const values = rows.map(get).map((v) => finite(v) ? v : null);
    const valid = values.filter(Number.isFinite);
    const mean = valid.length ? valid.reduce((a2, b2) => a2 + b2, 0) / valid.length : null;
    const count = 1 + (Date.parse(end) - Date.parse(start)) / 864e5;
    const label2 = date(start) + " — " + date(end);
    const text = `<div><small>${label2}</small><b>${mean == null ? "—" : sleep ? dur(mean * 3600) : unit(mean, suffix, 1)}</b><small>${valid.length} из ${count} дней</small></div>`;
    return { text, rows, values, mean };
  };
  const a = summary(range), b = summary(previousRange(range, key));
  const normal = reference(history, range[1], get).normal;
  const graph = a.values.filter(Number.isFinite).length < 2 ? "<small>График появится после двух замеров</small>" : lineChart(a.rows.map((x) => x.key), [{ name: label, unit: suffix, values: a.values }], { profile: true, normal }) + (normal == null ? "" : `<small class="norm-caption">Среднее за 30 дней до ${date(range[1])} · ${sleep ? dur(normal * 3600) : unit(normal, suffix, 1)}</small>`);
  const diff = a.mean == null || b.mean == null ? "" : sleep ? Math.round((a.mean - b.mean) * 60) : Math.round((a.mean - b.mean) * 10) / 10;
  const change = diff === "" ? "" : `<small>${diff === 0 ? "Без изменений" : (diff > 0 ? "+" : "−") + (sleep ? sleepDelta(diff * 60) : unit(Math.abs(diff), suffix === "%" ? "п. п." : suffix, 1))} к предыдущему периоду</small>`;
  return `<div class="px-trend">${title(sleep ? "Средняя длительность сна" : label + " · среднее")}<div class="px-averages">${a.text}${b.text}</div>${change}${graph}</div>`;
}
function nightSummary(history, day) {
  if (day.sleep == null || day.preliminary) return title("Сон", day.preliminary ? "Предварительно" : "Нет замера");
  const { normal: norm, previous } = reference(history, day.key, (d) => d.sleep);
  const base = norm ?? previous;
  const delta = day.sleep - base, goal = 28800 - day.sleep;
  const change = base == null ? "Сон" : (Math.abs(delta) < 30 ? "Без изменений" : (delta > 0 ? "+" : "−") + sleepDelta(delta)) + (norm != null ? " к личной норме" : " к прошлой ночи");
  return `<div class="sleep-summary"><span>${change}</span><small>${Math.abs(goal) < 30 ? "Цель достигнута" : (goal > 0 ? "До цели " : "Сверх цели ") + sleepDelta(goal)}</small></div>`;
}
function timeline(items) {
  if (!items?.length) return "";
  const begin = items[0].от, end = items.at(-1).до;
  const rects = items.map(({ от, до, фаза }) => {
    const i = stages.indexOf(фаза);
    if (i < 0 || i === 4) return "";
    return `<rect class="stage-${i}" x="${100 * (от - begin) / (end - begin)}%" width="${100 * (до - от) / (end - begin)}%" y="${4 + i * 23}" height="18" rx="2"/>`;
  });
  return `<div class="sleep-timeline">
        <svg aria-hidden="true" width="100%" height="96">${rects.join("")}</svg>
        <input aria-label="Время на графике сна" type="range" min="0" max="${Math.floor((end - begin - 1) / 1e3)}" value="0">
        <div class="pd-top"><small>${time(begin)}</small><small>${time((begin + end) / 2)}</small><small>${time(end)}</small></div>
        <output></output>
        <div class="stage-legend">${stageNames.slice(0, 4).map((text, i) => `<small><i class="stage-${i}"></i>${text}</small>`).join("")}</div>
    </div>`;
}
function bindTimeline(el, items) {
  if (!items?.length) return;
  const input = el.querySelector(".sleep-timeline input");
  if (!input) return;
  const output = el.querySelector(".sleep-timeline output");
  input.oninput = () => {
    const t = items[0].от + input.valueAsNumber * 1e3;
    const x = items.find((r) => r.от <= t && t < r.до);
    if (!x) return;
    output.textContent = time(x.от) + " – " + time(x.до) + " · " + stageNames[stages.indexOf(x.фаза)];
    input.defaultValue = input.value;
    input.setAttribute("aria-valuetext", output.textContent);
    input.parentElement.style.setProperty("--pos", 100 * input.valueAsNumber / input.max + "%");
  };
  input.oninput();
  input.addEventListener("input", () => input.parentElement.classList.add("reading"));
}
export function comparison(history, key, span, get) {
  const from = history.findIndex((d) => d.key === key);
  const period = (offset) => {
    const rows = history.slice(offset, offset + span).reverse();
    const values = rows.map((d) => get(d) ?? null);
    const valid = values.filter(Number.isFinite);
    return { rows, values, count: valid.length, mean: valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null };
  };
  return [period(from), period(from + span)];
}
let exerciseLink = false;
globalThis.addEventListener?.("hashchange", () => {
  if (location.hash !== "#/health?view=exercise") exerciseLink = false;
});
export function health(el, z, sections) {
  if (globalThis.location?.hash === "#/health?view=exercise" && !exerciseLink) {
    resetHealth();
    selected.page = "exercise";
    exerciseLink = true;
  }
  const { days, profile: p, synced, battery } = z.панель;
  const band = z.браслет || {}, history = z.панель.history || days;
  function draw() {
    const page = selected.page;
    const day = history.find((x) => x.key === selected.key) || history[0], current = day === history[0];
    if (selected.key && selected.key !== day.key) selected.key = selected.range = selected.period = null;
    const raw = band.дни?.find((x) => x.день === day.key);
    const { sleep, steps, meal, items, recovery, strain } = day;
    const read = selected.reading;
    const link = (to, label) => `<button class="pulse-link" data-page="${to}">${label} ›</button>`;
    const controls = tabs("page", [["today", current ? "Сегодня" : "Обзор"], ["band", "Браслет"], ["food", "Питание"], ["exercise", "Движение"]], page);
    const offset = Math.min(Math.floor(history.indexOf(day) / 7) * 7, Math.max(0, history.length - 7));
    const calendar = '<div class="pulse-week">' + history.slice(offset, offset + 7).reverse().map((x) => `<button data-date="${x.key}" aria-label="${date(x.key, "long")}" aria-pressed="${day === x}"><small>${new Date(x.key).toLocaleDateString("ru-RU", { weekday: "short", timeZone: "UTC" })}</small><b>${+x.key.slice(-2)}</b></button>`).join("") + "</div>";
    const span = selected.span;
    const multi = page === "band" && selected.range && selected.range[0] !== selected.range[1];
    const spanTabs = `<div class="px-switch">${[7, 30].map((n) => `<button data-span="${n}" aria-pressed="${span === n}">${n} дней</button>`).join("")}</div>`;
    const daySelect = `<select aria-label="Выбрать дату" data-health-date>${history.map((x, i) => `<option value="${x.key}" ${x === day ? "selected" : ""}>${i ? date(x.key, "long") : "Сегодня"}</option>`).join("")}</select>`;
    const trio = () => '<div class="pulse-trio">' + [
      ["sleep", "Сон", sleep, 28800, dur(sleep)],
      ["recovery", "Восстановление", recovery, 100, null],
      ["strain", "Нагрузка", strain, 21, fmt(strain, 1)]
    ].map(([id, name, v, max, label]) => `<button data-reading="${id}" aria-pressed="${page === "band" && read === id}">${gauge(id, v, max, label)}<small>${name}</small></button>`).join("") + "</div>";
    const trend = (label, suffix, get) => {
      if (multi) return periodTrend(history, selected.range, selected.period, label, suffix, get);
      const [a, b] = comparison(history, day.key, span, get);
      const normal = page === "band" ? reference(history, day.key, get).normal : null;
      const summary = (x) => x.count ? suffix === "ч" ? dur(Math.round(x.mean * 3600)) : unit(x.mean, suffix, 1) : "—";
      return `<div class="px-trend"><div class="pd-top"><strong>${label}</strong><small>${date(a.rows[0].key)} — ${date(day.key)}</small></div>
                <div class="px-averages">${[a, b].map((x, i) => `<div><small>${i ? "Предыдущие" : "Последние"} ${span} дн.</small><b>${summary(x)}</b><small>${x.count} из ${span} дней</small></div>`).join("")}</div>
                ${a.count < 2 ? "<small>График появится после двух замеров</small>" : lineChart(a.rows.map((d) => d.key), [{ name: label, unit: suffix, values: a.values }], { profile: true, normal })}
                ${normal != null && a.count >= 2 ? `<small class="norm-caption">Среднее за 30 дней до ${date(day.key)} · ${summary({ mean: normal, count: 30 })}</small>` : ""}</div>`;
    };
    function mealDiary() {
      const prior = history.find((d) => d.key < day.key && d.items?.length);
      const next = history.slice(0, history.indexOf(day)).reverse().find((d) => d.items?.length);
      const prev = prior ? `<button class="pulse-link" data-date="${prior.key}">Предыдущая · ${date(prior.key)} ›</button>` : "";
      const following = next ? `<button class="pulse-link" data-date="${next.key}">Следующая · ${date(next.key)} ›</button>` : "";
      return '<div class="food-diary">' + meals(items || []) + '<div class="food-dates">' + prev + following + "</div></div>";
    }
    function goals() {
      const goal = (page2, label, value, target, u) => `<button data-page="${page2}">
                <span>${label}<small>${gap(value, target, u)}</small></span>
                <span>${fmt(value)} <small>/ ${fmt(target)}${u}</small></span>${bar(value, target)}</button>`;
      return '<section class="daily-goals">' + title("Снижение веса", link("food", "Питание")) + goal("food", "Калории", meal?.ккал, p.ккал, " ккал") + goal("food", "Белок", meal?.белок, p.белок, " г") + goal("exercise", "Шаги", steps, p.шаги, "") + "</section>";
    }
    function nutrition() {
      const kcal = meal?.ккал;
      const macro = (k, name) => `<div><small>${name}</small><strong>${unit(meal?.[k], "г")}</strong>${bar(meal?.[k], p[k])}<small>${gap(meal?.[k], p[k], " г")}</small></div>`;
      return '<section class="pulse-food dc-layer"><div class="pd-top"><div><small>' + (kcal != null && p.ккал ? p.ккал === kcal ? "Цель достигнута" : p.ккал > kcal ? "Осталось" : "Сверх плана" : "Съедено") + '</small><div class="pulse-number">' + fmt(kcal != null && p.ккал && kcal !== p.ккал ? Math.abs(p.ккал - kcal) : kcal) + " <small>ккал</small></div></div>" + gauge("food", kcal, p.ккал) + "</div>" + row("Съедено " + unit(kcal, "ккал"), "Цель " + unit(p.ккал, "ккал")) + '<div class="pulse-macros">' + macro("белок", "Белок") + macro("жиры", "Жиры") + macro("углеводы", "Углеводы") + "</div></section>";
    }
    const walk = () => row("Шаги", fmt(steps) + " / " + fmt(p.шаги), gap(steps, p.шаги) + " · " + esc(day.source || "Нет источника"));
    const workouts = (z.тренировки.история || z.тренировки.последние || []).filter((w) => w.день === day.key);
    const info = insights({ history, day, band, raw, workouts, fmt, unit, title, row, bar, esc, time, trend, link, walk, nightSummary, trio });
    function bracelet() {
      if (read === "sleep") {
        const s = raw?.сон;
        const facts = [["Пробуждения", s?.пробуждения], ["Циклы сна", s?.циклы]].filter(([, n]) => n != null).map(([label, n]) => `<small>${label} <b>${fmt(n)}</b></small>`).join("");
        return trio() + nightSummary(history, day) + '<section class="sleep-night">' + title("Фазы сна", multi ? date(day.key) : "") + timeline(s?.интервалы) + sections.phases(s || {}) + (facts ? '<div class="sleep-facts">' + facts + "</div>" : "") + (s?.глубокийНеточно ? "<small>Глубокий сон оценён приблизительно.</small>" : "") + '</section><details class="sleep-more"' + (selected.expanded ? " open" : "") + "><summary>Сравнения и показатели</summary>" + (multi ? periodTrend(history, selected.range, selected.period) : spanTabs + trend("Сон", "ч", (d) => d.sleep == null || d.preliminary ? null : d.sleep / 3600)) + row("Длительность", dur(sleep), "Цель 8 ч") + row("Эффективность", unit(day.efficiency, "%", 1)) + (s?.вПостели != null ? row("В постели", dur(s.вПостели)) : "") + (s?.безДанных > 0 ? row("Без замера", unit(s.безДанных, "с")) : "") + (s?.непрерывно != null ? row("Самый длинный отрезок сна", dur(s.непрерывно)) : "") + row("Дыхание", unit(raw?.дыхание, "в мин", 1)) + (current ? sections.pulse : "") + sections.history + "</details>";
      }
      const load = read === "strain";
      const chart = load ? trend("Нагрузка", "", (d) => d.estimate ? null : d.strain) : trend("Восстановление", "%", (d) => d.preliminary ? null : d.recovery);
      return trio() + (load ? info.strain() : info.recovery()) + '<details class="sleep-more"' + (selected.expanded ? " open" : "") + "><summary>Сравнения и показатели</summary>" + (multi ? "" : spanTabs) + chart + (load ? trend("Активные минуты", "мин", (d) => d.activeMin) + trend("Шаги", "шагов", (d) => d.steps) : "") + (current ? sections.pulse : "") + sections.history + "</details>";
    }
    let body;
    if (page === "today") {
      const w = weekly(history, day.key, p.цельВес);
      const summary = '<section class="week-summary">' + title("За семь дней", date(w.from) + " — " + date(w.end)) + "<p>" + esc(w.forecast) + "</p><details><summary>Вес, питание, сон и движение</summary><small>Средние по дням с записями. В скобках изменение к предыдущей неделе при наличии хотя бы трёх дней в каждой. " + (current ? "Сегодняшний день ещё идёт." : "") + "</small>" + w.lines.map((line) => "<p>" + esc(line) + "</p>").join("") + "<small>Средний вес по неделям от ранней к текущей, кг</small><p>" + w.metrics[0].values.slice().reverse().map((n) => fmt(n, 2)).join(" → ") + "</p><small>Прогноз продолжает изменение среднего веса за четыре недели. Требуются свежий замер и снижение две недели подряд. Предварительный сон исключён.</small></details></section>";
      body = weightView(z.вес?.ряд || [], p.цельВес, day.key, selected.weightSpan) + summary + goals() + info.morning() + title("Дневник тренировок", link("exercise", "Все дни")) + (workouts.map((w2) => '<p class="workout-note">' + esc(w2.что) + "</p>").join("") || "<small>За день записей нет.</small>");
    } else if (page === "band") {
      const q = coverage(history, band.дни, day.key);
      const last = band.последнийЗамер;
      const stamp = last && Number.isFinite(new Date(last).getTime()) ? new Date(last).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null;
      body = bracelet() + '<details class="sleep-more"><summary>Данные браслета за 7 дней</summary><small>Дней с данными по ' + date(day.key) + " включительно</small>" + row("Сон", q.nights + " из 7", "Без предварительных ночей") + (q.nights ? row("Сумма фаз совпала со сном", q.matched + " из " + q.nights) : "") + (q.mismatch ? "<small>Расхождений по сумме фаз · " + q.mismatch + "</small>" : "") + (q.nights > q.matched + q.mismatch ? "<small>Ночей без полной разбивки · " + (q.nights - q.matched - q.mismatch) + "</small>" : "") + row("Восстановление", q.recovery + " из 7") + row("Нагрузка", q.band + " из 7") + row("Нагрузка по расчёту Пульса", q.estimate + " из 7") + (stamp ? "<small>Последний замер браслета · " + stamp + " МСК</small>" : "") + "</details>";
    } else if (page === "food") body = nutrition() + link("today", "Вес и цель") + title("Что ел", day.hasEntry ? `<a href="#/health/day/${day.key}">Дневник дня ›</a>` : "") + mealDiary() + '<details class="food-trends"' + (selected.foodOpen ? " open" : "") + "><summary>Динамика питания</summary>" + spanTabs + trend("Калории", "ккал", (d) => d.meal?.ккал) + ["белок", "жиры", "углеводы"].map((k) => "<details><summary>" + k[0].toUpperCase() + k.slice(1) + "</summary>" + trend(k[0].toUpperCase() + k.slice(1), "г", (d) => d.meal?.[k]) + "</details>").join("") + "</details>" + sections.food;
    else {
      const start = history[history.indexOf(day) + span - 1]?.key || history.at(-1).key;
      const workouts2 = (z.тренировки.история || z.тренировки.последние).filter((w) => w.день >= start && w.день <= day.key);
      body = walk() + bar(steps, p.шаги) + `<details class="training"></details><details class="training-log" hidden></details><button class="exercise-load" data-reading="strain">Пульс и нагрузка <span>${strain == null ? "Подробнее" : fmt(strain, 1) + " / 21"} ›</span></button>` + spanTabs + trend("Шаги", "шагов", (d) => d.steps) + title("Дневник тренировок", workouts2.length + " за период") + (workouts2.map((w) => `<button class="workout-day" data-workout="${w.день}"><small>${date(w.день)} · Пульс и нагрузка ›</small>${esc(w.что)}</button>`).join("") || "<small>За период записей нет.</small>") + "<details><summary>Активные минуты</summary>" + trend("Активность", "мин", (d) => d.activeMin) + "</details>";
    }
    el.innerHTML = `<div class="pd-top">${page === "band" && sections.choosePeriod ? "<small>" + (read === "strain" ? "Нагрузка · " : "Ночь на ") + date(day.key) + "</small>" : daySelect}<small>${synced ? "Браслет · " + date(new Date(synced + 108e5).toISOString().slice(0, 10)) + " " + time(synced) : "Нет связи с браслетом"}${battery != null ? " · " + fmt(battery) + "%" : ""}</small></div>
            ${page === "band" || page === "today" ? "" : calendar}${controls}<div class="pulse-page">${body}</div>`;
    const doc = el.ownerDocument;
    doc?.querySelector(".sleep-controls")?.remove();
    if (doc && page === "band" && sections.choosePeriod) {
      const header = doc.createElement("div");
      header.className = "home-controls sleep-controls";
      const key = selected.period || (current ? "1" : "custom");
      const range = selected.range || [day.key, day.key];
      header.innerHTML = `<button data-range>${key === "custom" && range[0] === range[1] ? date(day.key) : sections.periodName(key)} ▾</button>`;
      doc.querySelector(".top")?.append(header);
      const dialog = doc.createElement("dialog");
      dialog.className = "period-dialog";
      dialog.setAttribute("aria-label", "Выбор периода");
      el.append(dialog);
      const dates = history.map((x) => x.key).reverse();
      header.firstChild.onclick = () => sections.choosePeriod(dialog, dates, range, (period, custom) => {
        const next = periodRange(history[0].key, period, custom);
        selected.period = period;
        selected.range = next;
        selected.key = next[1];
        selected.expanded = next[0] !== next[1];
        draw();
      }, key);
    }
    if (page === "exercise") training(el.querySelector?.(".training"), day.key, band, z, esc);
    const more = el.querySelector?.(".sleep-more");
    if (more) more.ontoggle = () => {
      if (more.isConnected) selected.expanded = more.open;
    };
    const foodChart = el.querySelector?.(".food-trends");
    if (foodChart) foodChart.ontoggle = () => {
      if (foodChart.isConnected) selected.foodOpen = foodChart.open;
    };
    const picker = el.querySelector?.("[data-health-date]");
    if (picker) picker.onchange = () => {
      selected.range = selected.period = null;
      selected.key = picker.value;
      draw();
    };
    bindTimeline(el, raw?.сон?.интервалы);
    bindZones(el, raw?.band?.zones, time);
    el.querySelectorAll(".pd-meal").forEach((item, i) => {
      const id = day.key + "-" + i;
      item.open = selected.open.has(id);
      item.ontoggle = () => item.open ? selected.open.add(id) : selected.open.delete(id);
    });
  }
  el.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.weight != null) {
      selected.weightSpan = Number(b.dataset.weight);
    } else if (b.dataset.workout) {
      selected.range = selected.period = null;
      selected.key = b.dataset.workout;
      selected.page = "band";
      selected.reading = "strain";
      selected.expanded = false;
    } else if (b.dataset.page) {
      selected.expanded = false;
      selected.page = b.dataset.page;
      if (selected.page === "band") {
        selected.reading = "sleep";
        selected.expanded = !!(selected.range && selected.range[0] !== selected.range[1]);
      }
    } else if (b.dataset.span) {
      if (selected.page === "band") selected.expanded = true;
      if (selected.page === "food") selected.foodOpen = true;
      selected.span = Number(b.dataset.span);
    } else if (b.dataset.date) {
      selected.range = selected.period = null;
      selected.key = b.dataset.date;
    } else if (b.dataset.reading) {
      selected.page = "band";
      selected.reading = b.dataset.reading;
      selected.expanded = !!(selected.range && selected.range[0] !== selected.range[1]);
    } else return;
    draw();
    if (b.dataset.page || b.dataset.reading || b.dataset.workout) el.ownerDocument?.defaultView?.scrollTo(0, 0);
  };
  draw();
}
export { timeline, row, title, unit, gap };
function remaining(kg, goal) {
  return !goal ? "Цель не задана" : kg <= goal ? "Цель достигнута" : "Осталось " + unit(kg - goal, "кг", 1);
}
export function weightView(rows, goal, end, span = 30) {
  const all = rows.filter((x) => x.день <= end && Number.isFinite(x.кг));
  const last = all.at(-1);
  if (!last) return "<section>" + title("Вес", goal ? "Цель " + unit(goal, "кг", 1) : "") + "<small>Пока нет замеров</small></section>";
  const from = new Date(Date.parse(end) - (span - 1) * 864e5).toISOString().slice(0, 10);
  const points = all.filter((x) => !span || x.день >= from);
  const change = last.кг - points[0]?.кг;
  const diff = points.length < 2 ? "" : (change < 0 ? "−" : change > 0 ? "+" : "") + unit(Math.abs(change), "кг", 1);
  const label = (d) => date(d) + (d.slice(0, 4) !== end.slice(0, 4) ? " " + d.slice(0, 4) : "");
  const chart = points.length < 2 ? "<small>Для графика нужно два замера за период</small>" : lineChart(points.map((x) => x.день), [{ name: "Вес", unit: "кг", values: points.map((x) => x.кг) }], { profile: true, fill: true });
  return '<section class="weight-view pulse-food dc-layer">' + title("Вес · " + label(last.день), goal ? "Цель " + unit(goal, "кг", 1) : "") + '<div class="pd-top"><div class="pulse-number">' + fmt(last.кг, 1) + " <small>кг</small></div><strong>" + remaining(last.кг, goal) + '</strong></div><div class="px-switch">' + [7, 30, 90, 0].map((n) => '<button data-weight="' + n + '" aria-pressed="' + (span === n) + '">' + (n ? n + " дн." : "Всё") + "</button>").join("") + "</div>" + (diff ? row(label(points[0].день) + " — " + label(last.день), diff) : "") + chart + (points.length ? "<details><summary>Замеры · " + points.length + "</summary>" + points.reverse().map((x) => '<a class="well-row" href="#/health/day/' + x.день + '"><span>' + label(x.день) + "</span><b>" + unit(x.кг, "кг", 1) + " ›</b></a>").join("") + "</details>" : "") + "</section>";
}
