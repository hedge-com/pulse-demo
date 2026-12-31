import { уровень, periodRange } from "./periods.js";
import { date, esc, fmt } from "./health.js";
import { lineChart } from "./charts.js";
export function report({ dates, stats }, range) {
  const a = dates.indexOf(range[0]), b = dates.indexOf(range[1]);
  if (a < 0 || b < a) throw Error("Проверь период");
  const rows = stats.map((s) => {
    const start = s.values[a - 1], end = s.values[b];
    const from = Number.isFinite(start) ? уровень(start, s.первая) : null;
    const to = Number.isFinite(end) ? уровень(end, s.первая) : null;
    return {
      ...s,
      start,
      end,
      from,
      to,
      change: from && to ? end - start : null,
      gain: from && to ? to.уровень - from.уровень : null,
      gap: to && to.доля < 1 ? to.следующая - end : null
    };
  });
  const sum = (k) => rows.every((x) => x[k]) ? rows.reduce((s, x) => s + x[k].уровень, 0) : null;
  const closest = rows.filter((x) => x.gap != null).sort((x, y) => y.to.доля - x.to.доля)[0];
  return { rows, begin: sum("from"), end: sum("to"), closest, a, b };
}
export function weeksToLevel(x, a, b) {
  const length = b - a + 1;
  if (x.деньги || x.gap == null || !(x.change > 0) || length < 7) return null;
  if (x.values.slice(a, b + 1).some((n) => !Number.isFinite(n))) return null;
  return Math.ceil(x.gap * length / x.change / 7);
}
export function progressView(sheet, model, homeRange, usd, mask) {
  const title = sheet.querySelector("h2"), original = title.innerHTML;
  const select = sheet.querySelector("select");
  const goals = sheet.querySelectorAll(":scope > small, :scope > p, :scope > select, :scope > [data-goal-details]");
  const tabs = document.createElement("div"), page = document.createElement("section");
  tabs.className = "px-switch report-tabs";
  tabs.innerHTML = '<button data-page="report">Прогресс</button><button data-page="goal">Цель</button>';
  page.className = "report";
  sheet.firstElementChild.after(tabs, page);
  const to = homeRange[1];
  const periods = [["week", "Неделя"], ["month", "Месяц"], ["30", "30 дней"]].filter(([k]) => model.dates.includes(periodRange(to, k)[0]));
  let key = periods.find(([k]) => periodRange(to, k)[0] === homeRange[0])?.[0] || "home";
  if (key === "home") periods.unshift(["home", homeRange[0] === to ? "День" : "Дом"]);
  const tone = (n) => n > 0 ? "move-up" : n < 0 ? "move-down" : "";
  const signed = (n) => n > 0 ? "+" + n : String(n).replace("-", "−");
  const hide = () => {
    if (document.documentElement.classList.contains("hide-sums")) mask(true, page);
  };
  function view(which) {
    const show = which === "report";
    goals.forEach((el) => el.hidden = show);
    page.hidden = !show;
    sheet.classList.toggle("show-report", show);
    title.innerHTML = show ? "Мой уровень" : original;
    for (const b of tabs.children) b.setAttribute("aria-pressed", String(b.dataset.page === which));
    if (show) draw();
    else select.onchange();
    sheet.scrollTop = 0;
  }
  function draw(id) {
    const range = key === "home" ? homeRange : periodRange(to, key);
    const { rows, begin, end, closest, a, b } = report(model, range);
    const mark = (x) => x.деньги ? "data-money" : "data-absolute";
    const amount = (x, n, delta = false, gap = false) => {
      if (!Number.isFinite(n)) return "—";
      const dollar = x.деньги && usd && model.rates?.[b] > 0;
      const value = n / (dollar ? model.rates[b] : 1);
      const factor = dollar ? 100 : 1;
      const unit = dollar ? x.ед.replace("₽", "$") : x.ед;
      return `<span ${mark(x)}>${delta && n > 0 ? "+" : ""}${fmt(gap ? Math.ceil(value * factor) / factor : value, dollar ? 2 : 0).replace("-", "−")} ${esc(unit)}</span>`;
    };
    const controls = `<div class="report-period">${periods.map(([k, t]) => `<button data-period="${k}" aria-pressed="${k === key}">${t}</button>`).join("")}</div>
            <small>${date(range[0])} — ${date(to)} ${to.slice(0, 4)}</small>`;
    const selected = rows.find((x) => x.id === id);
    const moves = rows.filter((x) => x.gain).map((x) => esc(x.имя) + " " + signed(x.gain));
    const count = (fn) => rows.filter(fn).length;
    const pace = (x) => {
      const weeks = weeksToLevel(x, a, b);
      if (weeks == null) return "";
      return `<small>При таком темпе — около ${weeks} нед.</small>`;
    };
    if (!selected) {
      const diary = dailyLevels(model, a, b).reverse();
      const daily = groupDays(diary).map((d) => {
        const notes = d.moves.map(([name, delta]) => esc(name) + " " + signed(delta));
        if (d.gain == null) notes.push("Нет сравнения");
        const when = d.first ? date(d.first) + " — " + date(d.date) : date(d.date);
        return `<div class="report-row"><span>${when}</span><small>${notes.join(" · ") || "Без изменений"}</small>
                    <b class="${tone(d.gain)}">${d.level ?? "—"}</b></div>`;
      }).join("");
      page.innerHTML = controls + `<div class="report-total"><strong data-absolute>${begin ?? "—"} → ${end ?? "—"}</strong>
                <span data-absolute>${moves.join(" · ") || (begin == null || end == null ? "Данные неполные" : "Уровни без изменений")}</span></div>
                <small>Рост · ${count((x) => x.change > 0)}　Снижение · ${count((x) => x.change < 0)}${count((x) => x.change === 0) ? "　Без изменений · " + count((x) => x.change === 0) : ""}</small>
                ${closest ? `<button class="focus-report" data-detail="${closest.id}"><small>Ближе всего к новой ступени</small>
                ${esc(closest.имя)} · ещё ${amount(closest, closest.gap, false, true)} ›${pace(closest)}</button>` : ""}
                ${rows.map((x) => `<button class="report-row" data-detail="${esc(x.id)}"><span>${esc(x.имя)}</span>
                <small data-absolute>${x.gain ? x.from.уровень + " → " + x.to.уровень : x.to ? "Ур. " + x.to.уровень : "—"}</small>
                <b class="${tone(x.change)}">${amount(x, x.change, true)}</b>›</button>`).join("")}
                <small>Изменения с начала периода. Доход — средний за три полных месяца. Нажми на строку для разбора.</small>
                <details data-absolute><summary>Уровень по дням</summary>
                    <small>Справа общий уровень на конец дня</small>${daily}
                </details>`;
    } else {
      const x = selected;
      select.value = x.id;
      const labels = model.dates.slice(Math.max(0, a - 1), b + 1);
      const dollars = x.деньги && usd && model.rates?.[b] > 0;
      const values = x.values.slice(Math.max(0, a - 1), b + 1).map((v) => Number.isFinite(v) ? v / (dollars ? model.rates[b] : 1) : null);
      const daily = labels.filter((d) => d >= range[0]).slice(-7).reverse().map((d, j) => {
        const current = x.values[b - j], prior = x.values[b - j - 1];
        const diff = Number.isFinite(current) && Number.isFinite(prior) ? current - prior : null;
        return `<div class="report-row"><span>${date(d)}</span>
                    <small>${amount(x, current)}</small><b class="${tone(diff)}">${amount(x, diff, true)}</b></div>`;
      }).join("");
      const reasons = {
        доход: "Сравниваем средний доход за три полных месяца на каждую дату. Это значение меняется в начале месяца.",
        капитал: "Уровень зависит от чистого капитала. Изменение включает переводы и переоценку активов.",
        аудитория: "Считаем подписки на площадках. Один человек может быть подписан на нескольких.",
        связи: "Люди, с которыми был контакт. Считаем каждого один раз в пределах сети.",
        здоровье: "Каждый день с данными о здоровье и активности добавляет один балл."
      };
      page.innerHTML = controls + `<button data-all>‹ Все характеристики</button>
                <div class="report-total"><h2>${esc(x.имя)}</h2><b class="${tone(x.change)}">${amount(x, x.change, true)}</b></div>
                <div class="pd-top"><small>${amount(x, x.start)}</small><small>${amount(x, x.end)}</small></div>
                ${values.some(Number.isFinite) ? lineChart(labels, [{ name: x.имя, unit: dollars ? x.ед.replace("₽", "$") : x.ед, values }], { fill: true, money: x.деньги }) : ""}
                <details><summary>По дням</summary><small>Значение и изменение за день · до 7 последних дат</small>${daily}</details>
                <p>${reasons[x.id]}${dollars ? " Для сравнения обе суммы по курсу на конец периода." : ""}</p>
                ${x.gap != null ? `<button class="focus-report" data-target="${x.id}"><small>До ступени ${x.to.уровень + 1}</small>Ещё ${amount(x, x.gap, false, true)} ›${pace(x)}</button>` : ""}`;
    }
    page.onclick = (e) => {
      const d = e.target.closest("button")?.dataset;
      if (!d) return;
      if (d.period) {
        key = d.period;
        draw(id);
      } else if (d.detail) draw(d.detail);
      else if ("all" in d) draw();
      else if (d.target) {
        select.value = d.target;
        view("goal");
      }
    };
    hide();
    sheet.scrollTop = 0;
  }
  for (const button of tabs.children) button.onclick = () => view(button.dataset.page);
  view("report");
  sheet.tabIndex = -1;
  sheet.focus({ preventScroll: true });
}
export function dailyLevels({ dates, stats }, a, b) {
  const levelsAt = (i) => stats.map((s) => Number.isFinite(s.values[i]) ? уровень(s.values[i], s.первая).уровень : null);
  const rows = [];
  let prior = levelsAt(a - 1);
  for (let i = a; i <= b; i++) {
    const current = levelsAt(i);
    const level = current.every(Number.isFinite) ? current.reduce((n, x) => n + x, 0) : null;
    const gain = level != null && prior.every(Number.isFinite) ? level - prior.reduce((n, x) => n + x, 0) : null;
    const moves = current.flatMap((v, j) => v != null && prior[j] != null && v !== prior[j] ? [[stats[j].имя, v - prior[j]]] : []);
    rows.push({ date: dates[i], level, gain, moves });
    prior = current;
  }
  return rows;
}
export function groupDays(diary) {
  const groups = [];
  const quiet = (d) => d?.gain === 0 && !d.moves.length;
  for (const d of diary) {
    const prev = groups.at(-1);
    if (quiet(d) && quiet(prev) && d.level === prev.level && Date.parse(prev.first || prev.date) - Date.parse(d.date) === 864e5)
      prev.first = d.date;
    else groups.push({ ...d });
  }
  return groups;
}
