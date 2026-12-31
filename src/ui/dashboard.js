import { suggestion } from "./overview-tools.js";
import { levels, openGoal } from "./levels.js";
import { periodRange, dualStats, totalLevel } from "./periods.js";
import { shareDialog, changeLabel } from "./share.js";
import { lineChart } from "./charts.js";
import { esc, fmt, date, bar, homeHealth, resetHealth } from "./health.js";
import { открытые, blockOrder, timeTable, upcoming, largestBucket } from "./day.js";
export const selection = { period: "week", stat: "капитал" };
const prefs = { photo: true, first: false, agenda: true, chart: true, rings: true, favorites: true, капитал: true, доход: true, аудитория: true, связи: true };
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem("pulse-home-v1")));
} catch {
}
function digestHTML(rows) {
  if (!Array.isArray(rows) || !rows.length) return "";
  const label = (x) => {
    const at = new Date(x.at + 108e5).toISOString();
    return (x.hour === 22 ? "Итоги дня" : at.slice(11, 13) === "10" ? "Утренний разбор" : "Разбор дня") + " · " + date(at.slice(0, 10)) + " · " + at.slice(11, 16);
  };
  const body = (x) => x.lines.map((line) => "<p>" + esc(line) + "</p>").join("");
  return `<details class="home-digests"><summary>${label(rows[0])}</summary>${body(rows[0])}
        <small>Снимки в 10:00 и 22:00 МСК · за 7 дней</small>
        ${rows.slice(1).map((x) => "<details><summary>" + label(x) + "</summary>" + body(x) + "</details>").join("")}</details>`;
}
export function agenda({ briefs, plan, phone, planDay, events, health, finance }, today) {
  const now = new Date(Date.now() + 108e5).toISOString().slice(11, 16);
  const rows = timeTable(plan, phone, events, today);
  const late = открытые(plan, phone).filter((x2) => x2.item.date && x2.item.date < today);
  const due = rows.filter((x2) => x2.group !== "event");
  const done = plan?.done?.filter((t) => t.completed != null && new Date(t.completed + 108e5).toISOString().slice(0, 10) === today).length;
  const next = upcoming(rows, today, now);
  const x = next?.item;
  const label = next?.group === "event" ? x.allDay ? "Весь день" : x.date < today || x.time <= now ? "Сейчас" : x.time : x?.time || "";
  const day = health?.день;
  const tip = suggestion(plan, planDay, day, today);
  const tools = [["#/tasks", "Мой план"], ["#/inbox", "Входящие"]];
  const hints = [["#/tasks", late.length ? "Просрочено · " + late.length : "Все задачи"]];
  if (!prefs.rings && Number.isFinite(day?.шаги) && day.цельШагов > day.шаги)
    hints.push(["#/health", "До цели " + fmt(day.цельШагов - day.шаги) + " шагов"]);
  else if (!prefs.rings && Number.isFinite(day?.ккал) && day.цельКкал > 0) {
    const left = day.цельКкал - day.ккал;
    hints.push(["#/health", (left < 0 ? "Сверх цели " : "Осталось ") + fmt(Math.abs(left)) + " ккал"]);
  }
  const count = done == null ? "План дня" : done + " из " + (done + due.length) + " готово";
  return `<details class="home-agenda"><summary>
        <span class="pd-top"><strong>Сегодня</strong><small>${count}</small></span>
        ${x?.title ? `<span class="home-next">${label ? "<b>" + esc(label) + "</b>" : ""}${esc(x.title)}</span>` : ""}
        </summary>
        <div class="home-tools">${tools.map(([href, t]) => `<a href="${href}">${t}</a>`).join("")}</div>
        <button data-plan>План и календарь<span data-waiting></span></button>
        ${tip ? `<a class="home-tip" href="${tip.href}">${esc(tip.text)}</a>` : ""}
        ${hints.map(([href, t]) => `<a class="home-item" href="${href}">${t}</a>`).join("")}
        ${digestHTML(briefs)}</details>`;
}
export function controls() {
  const node = document.createElement("div");
  node.className = "home-controls";
  node.innerHTML = `<div class="seg pd-currency" role="group" aria-label="Основная валюта">
        <button data-currency="0" aria-label="Рубли">₽</button><button data-currency="1" aria-label="Доллары">$</button>
        </div><button data-range aria-haspopup="dialog"></button>
        <button data-hide-sums aria-label="Скрыть или показать суммы"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
        <path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="M3 3L21 21"/></svg></button>`;
  document.querySelector(".top").append(node);
  return node;
}
const tone = (n) => !Number.isFinite(n) || n === 0 ? "neutral" : n > 0 ? "up" : "down";
const isResult = (item) => item.periodTotal;
const movement = (item) => isResult(item) ? item.current : item.delta;
const comparison = (key) => ({
  week: "к прошлой неделе",
  prevWeek: "к предыдущей неделе",
  month: "к прошлому месяцу",
  prevMonth: "к предыдущему месяцу",
  year: "к прошлому году",
  "1": "ко вчерашнему дню",
  yesterday: "к позавчерашнему дню"
})[key] || "к прошлому периоду";
const signed = (n) => n < 0 ? "−" + fmt(-n) : (n > 0 ? "+" : "") + fmt(n);
const percentLabel = (n) => `<span class="move-${tone(n)}">${esc(changeLabel(n).replace(/^-/, "−"))}</span>`;
const quickPeriods = { "1": "Сегодня", week: "Неделя", month: "Месяц" };
const presets = [
  ["yesterday", "Вчера"],
  ["prevWeek", "Прошлая неделя"],
  ["prevMonth", "Прошлый месяц"],
  ["year", "Этот год"],
  ...[7, 14, 30, 90].map((n) => [String(n), n + " дней"])
];
export const periodName = (key) => quickPeriods[key] || presets.find(([k]) => k === key)?.[1] || "Свой период";
const caption = ([a, b = a]) => (a === b ? "" : date(a) + (a.slice(0, 4) !== b.slice(0, 4) ? " " + a.slice(0, 4) : "") + " — ") + date(b) + " " + b.slice(0, 4);
export function choosePeriod(dialog, dates, range, select, active = selection.period) {
  dialog.innerHTML = `<div class="pd-top"><h2>Период</h2><button data-close>Закрыть</button></div>
        <div class="pd-presets">${[...Object.entries(quickPeriods), ...presets].map(([k, v]) => `<button data-key="${k}" aria-pressed="${active === k}">${v}</button>`).join("")}</div>
        <form><strong>Свой период</strong><div class="pd-presets">${["С", "По"].map((v, i) => `<label>${v}<input type="date" required min="${dates[0]}" max="${dates.at(-1)}" value="${range[i]}"></label>`).join("")}</div>
        <small role="alert"></small><button class="pd-apply">Применить</button></form>`;
  dialog.querySelector("[data-close]").onclick = () => dialog.close();
  dialog.querySelectorAll("[data-key]").forEach((b) => b.onclick = () => {
    dialog.close();
    select(b.dataset.key);
  });
  dialog.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const [a, b] = Array.from(dialog.querySelectorAll("input"), (x) => x.value);
    if (a > b || !dates.includes(a) || !dates.includes(b)) {
      dialog.querySelector("small").textContent = "Проверь начало и конец периода";
      return;
    }
    dialog.close();
    select("custom", [a, b]);
  };
  dialog.onclose = () => {
    dialog.replaceChildren();
    dialog.onclose = null;
  };
  dialog.showModal();
  const rect = document.querySelector(".home-controls").getBoundingClientRect();
  dialog.style.marginTop = Math.min(rect.bottom + 3, Math.max(0, innerHeight - dialog.offsetHeight - 8)) + "px";
  dialog.style.marginRight = Math.max(0, Math.min(innerWidth - dialog.offsetWidth, innerWidth - rect.right)) + "px";
}
export function overview(el, model, mask, onCurrency = () => {
}) {
  const { dates, tasks, posts, rates } = model, today = dates.at(-1);
  const header = controls();
  const periodButton = header.querySelector("[data-range]");
  const currencies = header.querySelectorAll("[data-currency]");
  el.addEventListener("click", (e) => {
    if (e.target.closest('a[href="#/health"]')) resetHealth();
  });
  let usd = false;
  try {
    usd = localStorage.getItem("pulse-currency") === "USD";
  } catch {
  }
  function value(s, field) {
    const result = isResult(s);
    const showSign = field === "delta" || field === "current" && result;
    function label(item, tag, attr) {
      const v = item[field];
      const diff = field === "current" && !result ? item.delta : showSign ? v : null;
      const sign = showSign && v > 0 ? "+" : "";
      const amount = fmt(v, item.ед === "$" ? 2 : 0).replace(/^-/, "−");
      const metric = Number.isFinite(v) ? sign + amount + " " + esc(item.ед) : "—";
      return `<${tag} ${attr} class="move-${tone(diff)}">${metric}</${tag}>`;
    }
    if (!s.other) return label(s, "span", "data-absolute");
    return `<span class="pd-pair">${label(s, "span", "data-money")}${label(s.other, "small", "data-money")}</span>`;
  }
  const root = document.documentElement;
  const mode = () => !root.classList.contains("hide-sums") ? "all" : root.classList.contains("only-percent") ? "percent" : "money";
  try {
    if (mode() !== "all" && localStorage.getItem("pulse-only-percent") === "1") root.classList.add("only-percent");
  } catch {
  }
  function select(key, custom) {
    selection.period = key;
    selection.custom = custom;
    draw();
  }
  function draw() {
    const key = selection.period;
    const range = periodRange(today, key, selection.custom);
    if (!range.every((d) => dates.includes(d))) return select("1");
    const [from, to] = range, days = dates.slice(dates.indexOf(from), dates.indexOf(to) + 1);
    const stats = dualStats(model, range, key, usd);
    const count = (list) => list ? list.filter((d) => d >= from && d <= to).length : "—";
    const measured = stats.filter((s) => s.delta != null);
    const improved = measured.filter((s) => s.delta > 0).length;
    const { level, gain } = totalLevel(stats);
    const rate = rates?.[dates.indexOf(to)];
    const metrics = stats;
    const chosen = metrics.find((x) => x.id === selection.stat) || metrics[0];
    const period = periodName(key);
    const title = (t, sub = "") => `<div class="pd-top"><h2>${t}</h2><small>${sub}</small></div>`;
    const compare = (s) => s.change == null ? "Нет сравнения" : percentLabel(s.change) + " " + comparison(key);
    const line = (s) => {
      const plot = days.length > 1 && s.series.some(Number.isFinite) ? lineChart(days, [{ name: s.имя, unit: s.ед, values: s.series }], { mini: true, money: s.деньги }) : "";
      return `<div class="home-line trend-${tone(movement(s))}${s.periodTotal ? " income-line" : ""}"><button data-stat="${s.id}">${esc(s.имя)}</button>${plot || "<span></span>"}
                <b>${value(s, isResult(s) ? "current" : "delta")}</b><small>${s.periodTotal ? compare(s) : percentLabel(s.change)}</small></div>`;
    };
    const toggle = (k, t) => `<label><input type="checkbox" data-pref="${k}" ${prefs[k] ? "checked" : ""}>${esc(t)}</label>`;
    const pins = stats.filter((s) => prefs[s.id]);
    const chartBlock = '<section class="dc-layer pd-chart" ' + (prefs.chart ? "" : "hidden") + "></section>";
    const plan = prefs.agenda ? agenda(model, today) : "";
    const order = blockOrder(prefs);
    const names = { agenda: "Сегодня", chart: "График", rings: "Здоровье", favorites: "Избранное" };
    const blocks = {
      agenda: plan,
      chart: chartBlock,
      rings: prefs.rings ? "<section>" + homeHealth(model.health) + "</section>" : "",
      favorites: prefs.favorites && pins.length ? "<section>" + title("Избранное", period) + pins.map(line).join("") + "</section>" : ""
    };
    const agendaOpen = el.querySelector(".home-agenda")?.open;
    const opened = el.querySelector(".home-options")?.open;
    const waiting = el.dataset.waiting;
    periodButton.textContent = period + " ▾";
    el.innerHTML = `<section class="me-hero dc-light pd-profile ${prefs.photo ? "" : "small-photo"}"><div class="me-copy">
            <small>Марк · ${caption(range)}</small>
            <h2><button class="level-jump" aria-haspopup="dialog">Уровень <span data-absolute>${level ?? "—"}</span></button></h2>
            <p data-absolute>${gain != null ? 'Изменение уровня <b class="move-' + tone(gain) + '">' + signed(gain) + "</b>" : measured.length ? "Рост по " + improved + " из " + measured.length + " показателей" : "Нет данных для сравнения"}</p>
            <div class="me-chips"><div><span>Посты</span><b>${count(posts)}</b></div>
            <div><span>Закрыто дел</span><b>${count(tasks)}</b></div></div>
            </div><div class="me-photo"><img src="./avatar.svg" alt=""></div></section>
            ${order.map((k) => blocks[k]).join("")}
            <details class="home-stats"><summary>Все показатели</summary>${metrics.map(line).join("")}
            <small>Доход — результат за период. Процент у дохода показывает изменение к предыдущему периоду. Остальные — изменение за период. Нажми на название для подробностей.</small></details>
            ${levels(model, to)}
            <details class="home-options" ${opened ? "open" : ""}><summary>Настроить Дом</summary>
            ${toggle("photo", "Большое фото")}
            <h2>Порядок блоков</h2>
            ${order.map((k, i) => `<div class="block-order">${toggle(k, names[k])}
              <button data-up="${k}" aria-label="${names[k]} выше" ${i ? "" : "disabled"}>↑</button>
              <button data-down="${k}" aria-label="${names[k]} ниже" ${i < order.length - 1 ? "" : "disabled"}>↓</button></div>`).join("")}
            <h2>Избранное</h2>${stats.map((s) => toggle(s.id, s.имя)).join("")}
            <small data-money>${rate > 0 ? "1 $ ≈ " + fmt(rate, 4) + " ₽ · " + date(to) : "Курс недоступен"}</small>
            <label>Видимость <select data-privacy><option value="all">Всё видно</option><option value="money">Без сумм</option><option value="percent">Только %</option></select></label>
            <button class="pulse-link" data-share>Поделиться показателями</button></details>
            <dialog class="period-dialog" aria-label="Период"></dialog><dialog class="share-dialog" aria-label="Поделиться"></dialog>`;
    const dialog = el.querySelector("dialog"), chart = el.querySelector(".pd-chart");
    const jump = el.querySelector(".level-jump");
    if (jump) jump.onclick = () => openGoal(el, model, range, level, usd, mask);
    function graph(s) {
      const lvl = s.level;
      const note = { доход: "Доход накопительно, вместе с процентами и фондами. Уровень по среднему за 3 полных месяца", здоровье: "Дни с питанием, тренировкой или целью по шагам", аудитория: "Подписчики Telegram, Threads и Instagram", связи: "Уникальные авторы в каждой сети" }[s.id];
      const tabs = metrics.filter((x) => ["капитал", "доход", "аудитория"].includes(x.id));
      const bucket = s.id === "капитал" && largestBucket(model.finance, from, to);
      const breakdown = bucket ? "<p data-money>Самое большое изменение остатка · " + esc(bucket.name) + " " + signed(bucket.delta) + " ₽. Учитываются переводы и переоценка.</p>" : "";
      chart.dataset.trend = tone(movement(s));
      chart.innerHTML = `<div class="graph-tabs">${tabs.map((t) => `<button data-tab="${t.id}" aria-pressed="${s === t}">${t.имя}</button>`).join("")}</div>
                <small>${esc(s.имя)} · ${caption(range)}</small>
                <div class="pd-cal"><b class="dc-big">${value(s, "current")}</b>${s.periodTotal ? "" : "<span>" + percentLabel(s.change) + "</span>"}</div>
                ${s.periodTotal ? '<div class="income-compare">' + compare(s) + "</div>" : ""}
                ${s.delta != null ? '<div class="home-delta">Изменение ' + value(s, "delta") + "</div>" : ""}
                ${days.length === 1 || !s.series.some(Number.isFinite) ? "" : lineChart(days, [{ name: s.имя, unit: s.ед, values: s.series, other: s.other?.series, otherUnit: s.other?.ед }], { money: s.деньги, profile: true })}
                <details><summary>Подробнее</summary>
                ${'<div class="pd-compare">' + (s.periodTotal ? caption(s.previous) : date(s.previous[0])) + " · " + value(s, "base") + "</div>"}
                ${lvl ? `<div class="pd-next"><span data-absolute>Ур. ${lvl.уровень} ·</span> ${fmt(100 * lvl.доля)}% пути<span>${lvl.доля === 1 ? "Максимум" : `До ур. ${lvl.уровень + 1} · ${value(s, "gap")}${s.income ? "/мес" : ""}`}</span></div>${bar(lvl.доля, 1)}` : ""}
                ${breakdown}${note ? "<p>" + esc(note) + "</p>" : ""}<a href="${s.куда}">Открыть раздел ›</a></details>`;
      chart.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => {
        selection.stat = b.dataset.tab;
        graph(metrics.find((x) => x.id === selection.stat));
      });
      if (root.classList.contains("hide-sums")) mask(true, chart);
    }
    function saveLayout() {
      const before = el.querySelector(".home-options").getBoundingClientRect().top;
      try {
        localStorage.setItem("pulse-home-v1", JSON.stringify(prefs));
      } catch {
      }
      draw();
      window.scrollBy(0, el.querySelector(".home-options").getBoundingClientRect().top - before);
    }
    el.querySelectorAll("[data-pref]").forEach((input) => input.onchange = () => {
      prefs[input.dataset.pref] = input.checked;
      saveLayout();
    });
    el.querySelectorAll("[data-up],[data-down]").forEach((b) => b.onclick = () => {
      const i = order.indexOf(b.dataset.up || b.dataset.down), j = i + (b.dataset.up ? -1 : 1);
      if (!order[j]) return;
      [order[i], order[j]] = [order[j], order[i]];
      prefs.order = order;
      saveLayout();
    });
    if (el.querySelector("[data-plan]")) {
      if (agendaOpen) el.querySelector(".home-agenda").open = true;
      if (waiting) el.querySelector("[data-waiting]").textContent = waiting;
      el.querySelector("[data-plan]").onclick = () => {
        const fold = document.getElementById("day-fold");
        fold.open = true;
        fold.scrollIntoView({ block: "start" });
      };
    }
    dialog.onclick = (e) => {
      const r = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
    };
    const privacy = el.querySelector("[data-privacy]");
    privacy.value = mode();
    privacy.onchange = () => {
      const percent = privacy.value === "percent";
      root.classList.toggle("only-percent", percent);
      try {
        localStorage.setItem("pulse-only-percent", percent ? "1" : "0");
      } catch {
      }
      mask(privacy.value !== "all");
    };
    graph(chosen);
    if (document.documentElement.classList.contains("hide-sums")) mask(true, el);
    el.querySelectorAll("[data-stat]").forEach((b) => b.onclick = () => {
      selection.stat = b.dataset.stat;
      chart.hidden = false;
      graph(metrics.find((x) => x.id === selection.stat));
      chart.scrollIntoView({ block: "center" });
    });
    periodButton.onclick = () => choosePeriod(dialog, dates, range, select);
    el.querySelector("[data-share]").onclick = () => shareDialog(el.querySelector(".share-dialog"), stats, caption(range));
    currencies.forEach((b) => {
      const dollar = b.dataset.currency === "1";
      b.setAttribute("aria-pressed", String(usd === dollar));
      b.onclick = () => {
        if (usd === dollar) return;
        usd = dollar;
        try {
          localStorage.setItem("pulse-currency", usd ? "USD" : "RUB");
        } catch {
        }
        draw();
      };
    });
    onCurrency(usd);
  }
  draw();
}
