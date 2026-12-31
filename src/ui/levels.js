import { progressView } from "./person-progress.js";
import { уровень } from "./periods.js";
import { esc, fmt, date } from "./health.js";
export function levelLog(stat, dates, until) {
  const changes = [];
  let before = null;
  for (let i = 0; i < dates.length && dates[i] <= until; i++) {
    const n = stat.values[i];
    if (!Number.isFinite(n)) continue;
    const now = уровень(n, stat.первая).уровень;
    if (before != null && now !== before) changes.push({ date: dates[i], before, now });
    before = now;
  }
  return changes.reverse();
}
const rules = {
  капитал: "Чистый капитал в рублях.",
  доход: "Средний доход за три полных предыдущих месяца.",
  аудитория: "Сумма подписок на площадках. Один человек может быть подписан на нескольких.",
  связи: "Число людей, с которыми был контакт.",
  здоровье: "Дни с записями здоровья и активности."
};
export function levels(model, to) {
  const index = model.dates.indexOf(to);
  return `<details class="levels" id="level-breakdown"><summary>Уровни и история</summary>
    <p>Общий уровень — сумма всех характеристик на конец периода. Новая ступень любой из них даёт +1.</p>
    ${model.stats.map((s) => {
    const current = s.values[index];
    const lvl = Number.isFinite(current) ? уровень(current, s.первая) : null;
    const text = (n) => `<span ${s.деньги ? "data-money" : "data-absolute"}>${fmt(n)} ${esc(s.ед)}</span>`;
    const changes = levelLog(s, model.dates, to);
    return `<details><summary>${esc(s.имя)} <b data-absolute>${lvl ? "Ур. " + lvl.уровень : "Нет данных"}</b></summary>
        ${lvl ? `<div class="pd-bar" aria-hidden="true"><i style="width:${100 * lvl.доля}%"></i></div>` : ""}
        <p>${rules[s.id] || ""}</p>
        ${lvl ? `<div>Сейчас ${text(current)} · ${lvl.доля === 1 ? "Максимум" : "цель " + text(lvl.следующая) + " · осталось " + text(Math.ceil(lvl.следующая - current))}</div>` : ""}
        ${changes.slice(0, 6).map((c) => `<div class="pd-top"><small>${date(c.date)} ${c.date.slice(0, 4)}</small><span data-absolute class="move-${c.now > c.before ? "up" : "down"}">${c.before} → ${c.now}</span></div>`).join("") || "<small>Изменений уровня пока нет</small>"}
        <a href="${s.куда}">Открыть раздел ›</a></details>`;
  }).join("")}</details>`;
}
export function goalDetails(model, to, id, usd) {
  const i = model.dates.indexOf(to), x = model.stats.find((s) => s.id === id);
  const value = x?.values[i];
  if (!Number.isFinite(value)) return "<p>Нет данных на выбранную дату.</p>";
  const lvl = уровень(value, x.первая);
  const dollars = x.деньги && usd && model.rates?.[i] > 0;
  const rate = dollars ? model.rates[i] : 1;
  const unit = esc(dollars ? x.ед.replace("₽", "$") : x.ед);
  const amount = (n, gap = false) => {
    const v = n / rate, k = dollars ? 100 : 1;
    const rounded = gap ? Math.ceil(v * k) / k : v;
    return `<span ${x.деньги ? "data-money" : "data-absolute"}>${fmt(rounded, dollars ? 2 : 0)} ${unit}</span>`;
  };
  const goals = (model.goals || []).filter((g) => g.метрика === id && Number.isFinite(g.цель) && g.цель > 0);
  const personal = goals.map((g, j) => {
    const due = /^\d{4}-\d{2}-\d{2}$/.test(g.срок || "") ? " · " + g.срок.split("-").reverse().join(".") : "";
    const gap = g.цель - value;
    const percent = gap <= 0 ? 100 : Math.min(99.9, Math.max(0, 100 * value / g.цель));
    return `<div class="pd-top"><span>Личная цель${goals.length > 1 ? " " + (j + 1) : ""}</span> <b>${amount(g.цель)}</b></div>
        <small>${fmt(percent, 1)} % цели · ${gap > 0 ? "Осталось " + amount(gap, true) : "Цель достигнута"}${due}</small>`;
  }).join("");
  return `<small>${esc(x.имя)} · <span data-absolute>ур. ${lvl.уровень}${lvl.доля === 1 ? "" : " → " + (lvl.уровень + 1)}</span></small>
        <div class="need">${lvl.доля === 1 ? "Максимальный уровень" : "Ещё " + amount(lvl.следующая - value, true)}</div>
        <div class="pd-bar"><i style="width:${100 * lvl.доля}%"></i></div>
        <div class="pd-top"><small>${amount(value)}</small> <small>${amount(lvl.следующая)}</small></div>
        <p>${rules[id] || ""}${x.деньги && usd && !dollars ? " Нет курса на эту дату, показаны рубли." : ""}</p>
        ${personal}`;
}
export function openGoal(el, model, range, level, usd, mask) {
  const to = range[1];
  const sheet = document.createElement("dialog");
  sheet.className = "goal-sheet";
  sheet.setAttribute("aria-labelledby", "goal-title");
  const headline = Number.isFinite(level) ? `До уровня <span data-absolute>${level + 1}</span>` : "Уровни и цели";
  sheet.innerHTML = `<div class="pd-top"><h2 id="goal-title">${headline}</h2><button data-dismiss>Закрыть</button></div>
        <small>${Number.isFinite(level) ? "Достаточно одной новой ступени, если остальные показатели сохранят уровень." : "Для общего уровня не хватает данных."}</small>
        ${to === model.dates.at(-1) ? "" : `<p>Показатели на ${to.split("-").reverse().join(".")} · цели текущие</p>`}
        <select aria-label="Характеристика"></select>
        <div data-goal-details></div>
        <button data-history>Все уровни и история ›</button>`;
  el.append(sheet);
  const select = sheet.querySelector("select");
  for (const s of model.stats) select.add(new Option(s.имя, s.id));
  const i = model.dates.indexOf(to);
  select.value = model.stats.find((s) => Number.isFinite(s.values[i]))?.id || model.stats[0]?.id;
  select.onchange = () => {
    sheet.querySelector("[data-goal-details]").innerHTML = goalDetails(model, to, select.value, usd);
    if (document.documentElement.classList.contains("hide-sums")) mask(true, sheet);
  };
  select.onchange();
  sheet.querySelector("[data-dismiss]").onclick = () => sheet.close();
  sheet.querySelector("[data-history]").onclick = () => {
    sheet.close();
    const list = el.querySelector(".levels");
    list.open = true;
    list.querySelector("summary").focus({ preventScroll: true });
    list.scrollIntoView({ block: "start" });
  };
  sheet.onclose = () => sheet.remove();
  sheet.showModal();
  progressView(sheet, model, range, usd, mask);
}
