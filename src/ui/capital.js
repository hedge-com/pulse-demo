import { controls, selection, choosePeriod, periodName } from "./dashboard.js";
import { periodRange } from "./periods.js";
import { lineChart } from "./charts.js";
import { date, esc, fmt } from "./health.js";
import { hideSums } from "../lib/privacy.js";
import { snapshot, buckets, breakdown, expenses, sum } from "./capital-model.js";
const syncTime = (at) => at && Number.isFinite(new Date(at).getTime()) ? new Date(at).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
const title = { overview: "Капитал", accounts: "Счета" };
const tone = (n) => n > 0 ? "positive" : n < 0 ? "negative" : "";
const sign = (n) => n > 0 ? "+" : n < 0 ? "−" : "";
const pct = (n) => Number.isFinite(n) ? sign(n) + fmt(Math.abs(n), 2) + " %" : "—";
const money = (n, k, signed = false) => {
  if (!Number.isFinite(n)) return "—";
  const v = Number(n.toFixed(k ? 2 : 0));
  return `<span data-money>${signed ? sign(v) : v < 0 ? "−" : ""}${fmt(Math.abs(v), k ? 2 : 0)} ${k ? "$" : "₽"}</span>`;
};
const pair = (n, rate) => [n, Number.isFinite(n) && rate > 0 ? n / rate : null];
const links = (items) => `<div class="cap-links">${items.map(([path, text]) => `<a href="#/fin/${path}">${text} ›</a>`).join("")}</div>`;
const periodText = (days) => days.length === 1 ? date(days[0]) : date(days[0]) + " — " + date(days.at(-1));
const assetLabel = (g) => g.имя;
function structure({ slices, total }) {
  if (!total) return "";
  const share = (g) => g.value * 100 / total;
  return `<div class="cap-parts"><div>${slices.map((g) => `<i style="flex:${g.value}"></i>`).join("")}</div>
        <footer>${slices.map((g) => `<span>${esc(assetLabel(g))} ${fmt(share(g), 1)}%</span>`).join("")}</footer></div>`;
}
export function capitalPage(id, fin, panel, ops) {
  const filter = new URLSearchParams(location.hash.split("?")[1]).get("b");
  return {
    заголовок: title[id],
    html: '<div class="pd capital-page"><div class="cap-content"></div><dialog class="period-dialog" aria-label="Период"></dialog></div>',
    панель: [fin.обновлено, fin.капитал, fin.счета, fin.бюджет],
    после() {
      const root = document.querySelector(".cap-content"), header = controls();
      const rangeButton = header.querySelector("[data-range]");
      const dates = fin.история.slice(-366).map((p) => p.д);
      let k = 0, selected;
      try {
        k = Number(localStorage.getItem("pulse-currency") === "USD");
      } catch {
      }
      if (id === "accounts") rangeButton.remove();
      const pairNow = (n) => pair(n, fin.капитал.курсUSD);
      const hero = (label, values, when, signed = false) => `<div class="cap-title"><h2>${label}</h2><small>${when}</small></div>
                <div class="cap-hero ${signed ? tone(values[k]) : ""}">${money(values[k], k, signed)}<small>${money(values[1 - k], 1 - k, signed)}</small></div>`;
      const row = (name, values, { path, extra, signed = true } = {}) => {
        const tag = path ? "a" : "div";
        return `<${tag} class="cap-row" ${path ? `href="#/fin/${path}"` : ""}><span>${esc(name)}${path ? "&nbsp;›" : ""}</span>
                    <b class="${signed ? tone(values[k]) : ""}">${money(values[k], k, signed)}</b>
                    <small>${extra ?? money(values[1 - k], 1 - k, signed)}</small></${tag}>`;
      };
      function sources() {
        return '<details data-group="sources"><summary>Обновление данных</summary><p>Счета и операции · ' + syncTime(fin.обновлено) + " по Москве</p></details>";
      }
      function accounts() {
        const { groups, total, slices } = buckets(fin, fin.капитал.корзины);
        const group = (g) => {
          const extra = g.value > 0 && !g.вне ? (g.value / total < 1e-3 ? "&lt;0,1" : fmt(100 * g.value / total, 1)) + " %" : "";
          const items = g.accounts.map((a) => {
            const status = "", gap = "", diff = 0;
            const last = (d) => d.split("-").reverse().join(".");
            const broker = g.id === "инвестиции";
            const detail = [
              broker ? "оценка фондов на сегодня" : "",
              diff === null && a.последнийСнимок ? "последняя запись в снимках " + last(a.последнийСнимок) : "",
              (broker || diff === null) && a.последняяОперация ? "последняя операция " + last(a.последняяОперация) : ""
            ].filter(Boolean).join(" · ");
            const hint = [a.код, status, a.ставка ? fmt(a.ставка, 2) + " %" : "", a.вБалансе ? "" : "вне баланса"].filter(Boolean).join(" · ");
            const native = !["USD", "RUB"].includes(a.код) ? `<span data-money>${fmt(a.остаток, 6)} ${esc(a.код)}</span>` : void 0;
            return row(a.имя, pairNow(a.руб), { path: "account/" + encodeURIComponent(a.id), signed: false, extra: native }) + `<small>${esc(hint)}${gap}${detail ? `<br>${esc(detail)}` : ""}</small>`;
          }).join("");
          return `<details data-group="${esc(g.id)}" ${g.id === filter ? "open" : ""}><summary>${row(g.имя, pairNow(g.value), { signed: false, extra })}</summary>
                        <div class="cap-inner">${items}${g.id === "имущество" ? links([["details", "Управление имуществом"]]) : ""}</div></details>`;
        };
        const block = (name, test) => {
          const subset = groups.filter((g) => test(g) && (g.value || g.accounts.length));
          return subset.length ? `<h3>${name}</h3>` + subset.map(group).join("") : "";
        };
        return hero("Счета и долги", pairNow(fin.капитал.всего), date(fin.сегодня)) + "<small>Всё, что есть, минус долги</small>" + structure({ slices, total }) + block("Активы", (g) => !g.вне && g.id !== "долги" && g.value >= 0) + block("Обязательства", (g) => !g.вне && (g.id === "долги" || g.value < 0)) + block("Вне капитала", (g) => g.вне) + sources() + links([["debts", "Кредиты и долги"], ["details", "Баланс и имущество"], ["ops", "Операции"]]);
      }
      function overview(s) {
        const current = s.cash.at(-1), delta = s.delta, base = s.cash[0][k];
        const percent = base > 0 && delta[k] != null ? pct(delta[k] * 100 / base) : "—";
        const series = s.cash.map((x) => x[k]);
        const graph = series.every(Number.isFinite) ? lineChart(s.dates, [{ name: "Капитал", values: series, unit: k ? "$" : "₽" }], { money: true, profile: true }) : "<small>Нет курса за часть периода</small>";
        const month = s.days.at(-1).slice(0, 7);
        const flow = "flow?m=" + month;
        const parts = breakdown(fin.разбор, s);
        const spent = parts?.spent ?? expenses(ops, s);
        const other = delta.map((n, i) => n != null && spent && s.earnings[i] != null ? n - spent[i] - s.earnings[i] : null);
        let detail = row("Курсы и прочее", other);
        if (parts && other.every(Number.isFinite)) {
          const rest = other.map((n, i) => Object.entries(parts).reduce((v, [key, pair2]) => key === "spent" ? v : v - pair2[i], n));
          const item = (name, v) => Math.abs(v[0]) >= 0.5 || Math.abs(v[1]) >= 5e-3 ? row(name, v) : "";
          detail = '<details data-group="effects"><summary>' + row("Остальные изменения", other) + '</summary><div class="cap-inner">' + row("Влияние курсов", parts.fx) + item("Возвраты", parts.refund) + item("Начало учёта", parts.start) + item("Разница переводов", parts.moves) + item("Вне капитала", parts.outside) + item("Архив счетов", parts.archive) + item("Смена источника", parts.source) + item("Корректировки", parts.adjust) + item("Без разбивки", rest) + "<p>Курсы применяем к остаткам накануне. В переводах показываем разницу между списанием и зачислением.</p></div></details>";
        }
        const changes = row("Доходы", s.earnings, { path: flow });
        const budget = fin.бюджет;
        let plan = "";
        if (budget?.месяц === fin.сегодня.slice(0, 7)) {
          const target = sum(budget.строки.map((x) => x.план)), used = sum(budget.строки.map((x) => x.факт)), left = target - used;
          if (target > 0) plan = `<a class="cap-box" href="#/fin/budget"><div class="cap-title">Бюджет · ${esc(new Date(fin.сегодня).toLocaleDateString("ru-RU", { month: "long" }))} ›<small>${left < 0 ? "Сверх плана" : "Осталось"} ${fmt(Math.abs(left) * 100 / target, 1)}%</small></div>
                        <div class="cap-plan ${left < 0 ? "negative" : ""}">${money(pairNow(Math.abs(left))[k], k)} <small>из ${money(pairNow(target)[k], k)}</small></div>
                        <div class="cap-track"><i style="width:${Math.min(100, Math.max(0, used * 100 / target))}%"></i></div></a>`;
        }
        return hero("Чистый капитал", current, periodText(s.days)) + `<div class="cap-change ${tone(delta[k])}">${money(delta[k], k, true)} ${money(delta[1 - k], 1 - k, true)} <span>${percent}</span></div>${graph}
                    <a class="cap-assets" href="#/fin/accounts"><div class="cap-title"><h3>Где деньги</h3><span>Счета на сегодня ›</span></div>
                    ${structure(buckets(fin, s.end.к))}</a>
                    <div class="cap-title"><h3>Что изменилось</h3><a href="#/fin/ops?m=${month}">Операции ›</a></div>` + changes + (spent ? row("Расходы", spent, { path: flow }) + detail : '<p>Нет полной выборки расходов. <a href="#/fin/' + flow + '">Отчёт за месяц ›</a></p>') + "<details><summary>Как считается изменение</summary><p>Сравниваем с концом дня перед периодом. В доходах — работа, проценты и фонды. Расходы показаны до возвратов. В долларах пересчитываем каждое движение по курсу его дня.</p></details>" + sources() + plan + (fin.рубли?.вМесяц >= 1 ? row("Проценты по рублям, в месяц", pairNow(fin.рубли.вМесяц), { path: "returns" }) : "") + links([["returns", "Доходность"], ["flow", "Доходы и расходы"], ...!plan ? [["budget", "Бюджет и планы"]] : [], ["details", "Подробный баланс и имущество"]]);
      }
      function draw() {
        const opened = [...root.querySelectorAll("details[data-group][open]")].map((e) => e.dataset.group);
        const range = periodRange(fin.сегодня, selection.period, selection.custom);
        header.querySelectorAll("[data-currency]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.currency === k)));
        const back = id === "overview" ? "" : '<a class="cap-back" href="#/fin">‹ Капитал</a>';
        const s = id === "accounts" ? null : snapshot(fin, panel, range);
        root.innerHTML = back + (id === "accounts" ? accounts() : !s ? "<p>Нет ежедневных данных за весь период. Выберите период в шапке.</p>" : overview(s));
        root.querySelectorAll("[data-group]").forEach((e) => {
          if (opened.includes(e.dataset.group)) e.open = true;
        });
        rangeButton.textContent = periodName(selection.period) + " ▾";
        rangeButton.onclick = () => choosePeriod(document.querySelector(".capital-page dialog"), dates, range, (period, custom) => {
          Object.assign(selection, { period, custom });
          selected = null;
          draw();
        });
        if (document.documentElement.classList.contains("hide-sums")) hideSums(true, root);
      }
      header.querySelectorAll("[data-currency]").forEach((b) => b.onclick = () => {
        k = +b.dataset.currency;
        try {
          localStorage.setItem("pulse-currency", k ? "USD" : "RUB");
        } catch {
        }
        draw();
      });
      draw();
      if (filter) root.querySelector("[data-group][open]")?.scrollIntoView({ block: "nearest" });
    }
  };
}
