import { percent } from "../lib/format.js";
import { hideSums } from "../lib/privacy.js";
export const реальная = (ставка, инфляция) => Number.isFinite(ставка) && Number.isFinite(инфляция) ? (1 + ставка / 100) / (1 + инфляция / 100) - 1 : null;
const дата = (д) => (/* @__PURE__ */ new Date(д + "T12:00:00Z")).toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
export function yieldsUI({ esc, карточка, руб, вал, пр, класс, отправить, показать }) {
  const ставка = (x) => percent(x, { digits: 1 });
  const строка = (имя, под, v, тон = "") => `<div class="quest task-row fin-yield"><span>${имя}${под ? `<small class="sub">${под}</small>` : ""}</span><b class="${тон}">${v}</b></div>`;
  let период = "месяц";
  const валюта = () => {
    try {
      return Number(localStorage.getItem("pulse-currency") === "USD");
    } catch {
      return 0;
    }
  };
  const сум = (п, k) => вал(п[k], k ? "USD" : "RUB", { знак: true });
  function итог(д) {
    const k = валюта(), о = д.рубли.периоды[период];
    const т = (id) => {
      const x = д.анализ?.[id]?.[период === "месяц" ? "month" : "all"];
      return x?.twr;
    };
    const кн = (атр, v, на, текст) => `<button type="button" data-${атр}="${v}" aria-pressed="${на}" class="${на ? "on" : ""}">${текст}</button>`;
    const проц = (имя, id) => т(id) == null ? "" : `${имя} ${пр(т(id))}`;
    return `<div class="yield-tools"><div class="seg">${кн("span", "месяц", период === "месяц", "Месяц")}${кн("span", "всё", период === "всё", "12 месяцев")}</div>
            <div class="seg">${кн("cur", 0, !k, "₽")}${кн("cur", 1, !!k, "$")}</div></div>
            <div class="yield-hero"><b class="dc-big">${сум(о.итого, k)}</b><small>${дата(о.от)} — ${дата(о.до)}</small></div>` + строка("Фонды и валюта", [проц("фонды", "инвестиции"), проц("доллары", "валюта")].filter(Boolean).join(" · ") + " за период", сум(о.доллары, k), класс(о.доллары[k])) + строка("Рубли", "проценты, которые банк уже выплатил", Math.abs(о.рубли[k]) < 0.5 ? вал(0, k ? "USD" : "RUB") : сум(о.рубли, k), класс(Math.round(о.рубли[k]))) + строка("Влияние курса", "в итог выше не входит", сум(о.курс, k), класс(о.курс[k]));
  }
  function счёт(с, инфляция) {
    const откуда = { "банк": "ставку передал банк", "вручную": "ставка указана вручную", "по выплате": "ставка по последней выплате" }[с.откуда];
    const р = реальная(с.ставка, инфляция);
    const под = [
      с.ставка != null ? `${ставка(с.ставка)} годовых · ${откуда}` : с.копилка ? "доход неизвестен" : "ставка не указана",
      с.накапало >= 0.5 ? `накапало ${руб(с.накапало)}, ещё не выплачено` : "",
      с.последняя?.сумма >= 1 ? `последняя выплата ${дата(с.последняя.день)}, ${руб(с.последняя.сумма)}` : "",
      с.выплата ? `ближайшая выплата ${дата(с.выплата)}` : "",
      с.безВыплаты ? "прошлая выплата на счёт не пришла" : "",
      с.срокДо && с.доКонца != null ? `до конца вклада ${дата(с.срокДо)} ещё около ${руб(с.доКонца)}` : "",
      р != null ? `сверх инфляции ${пр(р)} в год` : ""
    ].filter(Boolean).join("<br>");
    const форма = с.копилка || false ? "" : `<details class="yield-rate"><summary>${с.ставка == null ? "Указать ставку" : "Изменить ставку"}</summary>
            <form class="note-form" data-rate="${esc(с.id)}"><input name="rate" inputmode="decimal" autocomplete="off" aria-label="Ставка, % годовых" placeholder="% годовых" value="${с.откуда === "вручную" ? String(с.ставка).replace(".", ",") : ""}"><button class="dc-btn" type="submit">Сохранить</button></form></details>`;
    return строка(`<a href="#/fin/account/${encodeURIComponent(с.id)}">${esc(с.имя)}</a>`, под, руб(с.остаток)) + форма;
  }
  function html(д) {
    const р = д.рубли;
    if (!р) return "";
    const инф = д.ориентиры?.inflation;
    const реал = реальная(р.ставка, инф);
    const мес = р.запас && (/* @__PURE__ */ new Date(р.запас.месяц + "-15")).toLocaleDateString("ru-RU", { month: "long" });
    return карточка("Сколько заработали деньги", "без пополнений и выводов", `<div data-yield>${итог(д)}</div>`) + '<div class="two">' + карточка(
      "Рубли под процентом",
      р.ставка != null ? `в среднем ${ставка(р.ставка)} годовых` : "",
      строка("Капает в месяц", реал != null ? `сверх инфляции ${пр(реал)} в год` : "", `≈ ${руб(р.вМесяц)}`) + строка("Накапало с последней выплаты", "оценка, в капитал войдёт после выплаты", руб(р.накапало)) + строка("Выплачено с начала года", "по операциям банка", руб(р.заГод)) + р.счета.map((с) => счёт(с, инф)).join("")
    ) + карточка(
      "Запас в рублях",
      "карта отдельно от подушки",
      строка("Под рукой", "карты и наличные на срочные траты", руб(р.подРукой)) + строка("Подушка", р.запас ? `хватит на ${String(Math.round(р.запас.месяцев * 10) / 10).replace(".", ",")} мес. при расходах как в ${мес === "март" || мес === "август" ? мес + "е" : мес.slice(0, -1) + "е"}` : "вклады и накопительные", руб(р.подушка))
    ) + "</div>";
  }
  function bind(д) {
    const блок = document.querySelector("[data-yield]");
    if (блок) блок.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.span) период = b.dataset.span;
      if (b.dataset.cur) try {
        localStorage.setItem("pulse-currency", b.dataset.cur === "1" ? "USD" : "RUB");
      } catch {
      }
      блок.innerHTML = итог(д);
      if (document.documentElement.classList.contains("hide-sums")) hideSums(true, блок);
    };
    for (const f of document.querySelectorAll("[data-rate]")) f.onsubmit = async (e) => {
      e.preventDefault();
      const r = await отправить("/api/fin/rate", { id: f.dataset.rate, ставка: f.elements.rate.value });
      if (r.ошибка) alert(r.ошибка);
      else показать();
    };
  }
  return { html, bind };
}
