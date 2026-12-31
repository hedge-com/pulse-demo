import { schedule, reserve } from "./loans.js";
import { hideSums } from "../lib/privacy.js";
export function analysisUI({ esc, карточка, руб, вал, пр, имяКорзины, месПолн }) {
  const date = (d) => d.split("-").reverse().join(".");
  const loanAccounts = (d) => d.счета.filter((x) => x.тип === "loan" && x.остаток < 0 && Number.isFinite(x.ставка));
  const line = (label, info, value) => `<div class="quest task-row fin-analysis"><span>${label}<small class="sub">${info}</small></span><b>${value}</b></div>`;
  function returns(d) {
    if (!d.анализ) return "";
    const block = (key, annual = false) => Object.entries(d.анализ).reverse().map(([id, r]) => {
      const x = r[key];
      if (!x) return "";
      const title = id === "всего" ? "Весь капитал" : esc(имяКорзины(d, id));
      return line(
        title,
        `${date(x.from)} — ${date(x.to)}<br>${annual ? "XIRR годовых" : "TWR за период"} ${пр(annual ? x.xirr : x.twr)}`,
        вал(x.gain, d.доходность[id]?.валюта || "RUB", { знак: true })
      );
    }).join("") || "<p>Нет начального остатка для сравнения.</p>";
    return карточка("Доходность по дням", "с начала месяца", block("month") + "<details><summary>За последние 12 месяцев</summary>" + block("all") + '</details><details><summary>Годовая ставка XIRR</summary><p class="note">Пересчёт на год по датам взносов и выводов. Это не прогноз.</p>' + block("all", true) + '</details><p class="note">TWR связывает результаты дней. Взносы и выводы учитываем в конце дня. XIRR — годовая ставка по датам движения денег. На коротком периоде она может быть очень высокой. Прочерк означает, что расчёт ненадёжен. Весь капитал учитывает валютную переоценку.</p>');
  }
  function subscriptions(d) {
    if (!d.подписки) return "";
    return карточка("Возможные подписки", "на сегодня", d.подписки.map(
      (x) => line(
        `<a href="#/fin/ops?q=${encodeURIComponent(x.name)}">${esc(x.name)}</a>`,
        "Последнее " + date(x.date) + " · следующее около " + date(x.next),
        вал(x.amount, x.currency)
      )
    ).join("") || "Нет трёх похожих ежемесячных списаний.");
  }
  function funds(d, cost) {
    if (d.фонды === void 0) return "";
    const calc = cost > 0 ? карточка("Цель подушки", "по средним расходам за последние полные месяцы", `
            <form class="note-form" data-reserve>
            <label>Месяцев запаса<input name="months" type="number" min="1" max="120" required></label>
            <label>Взнос в месяц, ₽<input name="payment" type="number" min="1" required autocomplete="off"></label>
            <button type="submit" class="dc-btn">Рассчитать</button></form>
            <div aria-live="polite"></div><p class="note">Сценарий без процентов. Фонды и остатки не меняются.</p>`) : "";
    return calc + карточка("Копилки и цели", "сколько уже отложено", d.фонды === null ? "Не удалось прочитать фонды." : d.фонды.map((f) => line(esc(f.name), f.target > 0 ? (f.monthly ? "За месяц " + руб(f.added) + " из " : "Цель ") + руб(f.target) : "Без фиксированной цели", руб(f.balance))).join("") || "Копилок пока нет.");
  }
  function bindReserve(d, cost) {
    const form = document.querySelector("[data-reserve]");
    if (!form) return;
    form.onsubmit = (e) => {
      e.preventDefault();
      const r = reserve(d.капитал.корзины.подушка || 0, cost, form.elements.months.valueAsNumber, form.elements.payment.valueAsNumber);
      form.elements.payment.value = "";
      const output = form.nextElementSibling;
      output.innerHTML = r ? line("Цель", r.months ? "Взносов до цели · " + r.months : "Цель достигнута", руб(r.target)) + line("Осталось накопить", "", руб(r.gap)) : "Проверь сумму и срок.";
      if (document.documentElement.classList.contains("hide-sums")) hideSums(true, output);
    };
  }
  function loans(d) {
    if (!d.анализ) return "";
    const accounts = loanAccounts(d);
    if (!accounts.length) return "";
    const next = /* @__PURE__ */ new Date(d.сегодня.slice(0, 7) + "-01");
    next.setUTCMonth(next.getUTCMonth() + 1);
    return карточка("Когда закроется кредит", "расчёт по текущему остатку", accounts.map(
      (a, i) => `<details><summary>${esc(a.имя)} · ${вал(-a.остаток, a.код)}</summary>
            <form class="note-form" data-loan="${i}"><label>Платёж в месяц, ${esc(a.код)}
            <input name="payment" type="number" step="0.01" min="0.01" required autocomplete="off"></label>
            <label>Первый платёж<input name="first" type="month" min="${d.сегодня.slice(0, 7)}" value="${next.toISOString().slice(0, 7)}" required></label>
            <button type="submit" class="dc-btn">Рассчитать</button></form><div aria-live="polite"></div></details>`
    ).join("") + '<p class="note">Оценка при фиксированной ставке и равных ежемесячных платежах, без комиссий и страховок. Ввод не сохраняется.</p>');
  }
  function bind(d) {
    const accounts = loanAccounts(d);
    for (const form of document.querySelectorAll("[data-loan]")) form.onsubmit = (e) => {
      e.preventDefault();
      const a = accounts[form.dataset.loan], output = form.nextElementSibling;
      const rows = schedule(-a.остаток, a.ставка, form.elements.payment.valueAsNumber, form.elements.first.value);
      form.elements.payment.value = "";
      if (!rows) {
        output.textContent = "Проверь платёж. Он должен покрывать проценты и закрывать долг за 50 лет.";
        return;
      }
      output.innerHTML = line("Последний платёж", месПолн(rows.at(-1).month) + " · платежей " + rows.length, вал(rows.at(-1).payment, a.код)) + line("Проценты за срок", "", вал(rows.reduce((n, r) => n + r.interest, 0), a.код)) + "<details><summary>График по месяцам</summary>" + rows.map((r) => line(месПолн(r.month), "Проценты " + вал(r.interest, a.код) + " · остаток " + вал(r.left, a.код), вал(r.payment, a.код))).join("") + "</details>";
      if (document.documentElement.classList.contains("hide-sums")) hideSums(true, output);
    };
  }
  return { returns, subscriptions, funds, bindReserve, loans, bind };
}
