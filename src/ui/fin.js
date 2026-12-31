import { capitalPage } from "./capital.js";
import { lineChart } from "./charts.js";
import { analysisUI } from "./analysis.js";
import { yieldsUI } from "./yields.js";
import { percent } from "../lib/format.js";
export function страницыФинансов({ $, esc, карточка, api, отправить, показать, датаКор }) {
  const NB = " ";
  const цел = (n) => String(Math.round(Math.abs(n ?? 0))).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  const руб = (n, { знак = false } = {}) => n == null ? "—" : `<span data-money>${n < 0 ? "−" : знак && n > 0 ? "+" : ""}${цел(n)}${NB}₽</span>`;
  const вал = (n, код, { знак = false } = {}) => {
    const сим = { RUB: "₽", USD: "$", EUR: "€" }[код] || код;
    return `<span data-money>${n < 0 ? "−" : знак && n > 0 ? "+" : ""}${сим === "$" || сим === "€" ? сим : ""}${цел(n)}${сим === "₽" ? NB + "₽" : сим === "$" || сим === "€" ? "" : NB + сим}</span>`;
  };
  const пр = (x) => x == null ? "—" : percent(x * 100, { digits: 1, sign: true });
  const класс = (n) => n > 0 ? "dc-up" : n < 0 ? "dc-down" : "";
  const МЕС = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  const мес = (k) => `${МЕС[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}`;
  const месПолн = (k) => (/* @__PURE__ */ new Date(k + "-15")).toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
  let кеш = null, кешКогда = 0;
  const данные = async (свежие = false) => {
    if (!кеш || свежие || Date.now() - кешКогда > 6e4) {
      const fin = await api("/api/fin");
      кеш = fin;
      кешКогда = Date.now();
    }
    return кеш;
  };
  async function экран(id) {
    const fin = await данные(id === "overview");
    const ops = id === "overview" && !fin.разбор ? await api("/api/fin/ops").catch(() => null) : null;
    const panel = fin.поДням ? { dates: fin.поДням.map((r) => r[0]), rates: fin.поДням.map((r) => r[1]), earnings: fin.поДням.map((r) => r[2]) } : id === "accounts" ? null : (await api("/api/me").catch(() => null))?.панель;
    return capitalPage(id, fin, panel, ops);
  }
  const крошки = [["#/fin", "Капитал"]];
  const имяКорзины = (д, id) => д.корзины.find((k) => k.id === id)?.имя || id;
  const деньгиРаботают = yieldsUI({ esc, карточка, руб, вал, пр, класс, отправить, показать: () => {
    кеш = null;
    показать();
  } });
  const insights = analysisUI({ esc, карточка, руб, вал, пр, имяКорзины, месПолн });
  function график(история, { дней = 365 } = {}) {
    const т = история.slice(-Math.min(история.length, дней > 400 ? история.length : дней));
    if (т.length < 2) return '<div class="empty">Мало данных.</div>';
    return lineChart(т.map((x) => x.д), [{ name: "Баланс", values: т.map((x) => x.в), unit: "₽" }], { money: true });
  }
  function столбики(ряд, { ключ, подпись = (x) => мес(x.месяц), ссылка = null } = {}) {
    if (!ряд.length) return '<div class="empty">Нет данных.</div>';
    const max = Math.max(...ряд.map((x) => Math.abs(x[ключ] || 0)), 1);
    return `<div class="fin-bars">${ряд.map((x) => {
      const v = x[ключ] || 0;
      const h = Math.round(Math.abs(v) / max * 100);
      return `<div class="col ${v < 0 ? "neg" : ""}" data-amount="${Number(v)}" title="${esc(x.месяц || подпись(x))}"${ссылка ? ` data-href="${esc(ссылка(x))}"` : ""}><span class="v" data-money>${v < 0 ? "−" : ""}${цел(v / 1e3)}к</span><i style="height:${Math.max(h, 2)}%"></i><span class="m">${esc(подпись(x))}</span></div>`;
    }).join("")}</div>`;
  }
  const сменаЗа = (история, дней) => {
    const к = история.at(-1);
    const ц = история.find((x) => x.д >= new Date(Date.parse(к.д) - дней * 864e5).toISOString().slice(0, 10));
    return ц ? к.в - ц.в : null;
  };
  const страницы = {
    "/fin": () => экран("overview"),
    "/fin/accounts": () => экран("accounts"),
    async "/fin/details"() {
      const д = await данные(true);
      const к = д.капитал;
      const и = д.история;
      const активы = д.корзины.filter((x) => x.id !== "долги" && !x.вне).map((x) => ({ ...x, v: к.корзины[x.id] || 0 })).filter((x) => x.v > 0.5);
      const всегоАктивы = активы.reduce((s, x) => s + x.v, 0);
      const долги = к.корзины.долги || 0;
      const тек = д.поМесяцам.at(-1);
      const прош = д.поМесяцам.at(-2);
      const разбор = (x) => x ? `<table class="click"><tr data-href="#/fin/flow?m=${x.месяц}"><td>Доходы: работа и прочее</td><td class="n">${руб(x.доход, { знак: true })}</td></tr>
                <tr data-href="#/fin/returns"><td>Доходы: заработал капитал (фонды, проценты)</td><td class="n ${класс(x.капитал)}">${руб(x.капитал, { знак: true })}</td></tr>
                <tr data-href="#/fin/flow?m=${x.месяц}"><td>Расходы</td><td class="n">${руб(-x.расход)}</td></tr>
                ${Math.abs(x.началоУчёта) > 1 ? `<tr><td>Начало учёта новых счетов</td><td class="n">${руб(x.началоУчёта, { знак: true })}</td></tr>` : ""}
                <tr><td>Курсы валют и прочее</td><td class="n">${руб(x.курсыИПрочее + x.корректировки, { знак: true })}</td></tr>
                <tr><td><b>Итого изменение</b></td><td class="n ${класс(x.изменение)}"><b>${руб(x.изменение, { знак: true })}</b></td></tr></table>` : '<div class="empty">Нет данных.</div>';
      return {
        заголовок: "Подробный баланс",
        крошки,
        html: `<div class="grid4">
                  <a class="fhero dc-layer" href="#/fin/accounts" data-reveal><small>Капитал</small><b class="dc-big" data-money>${к.всего < 0 ? "−" : ""}${цел(к.всего)}${NB}₽</b><span><span data-money>$${цел(к.usd)}</span> · за 30 дней <span class="${класс(сменаЗа(и, 30))}">${руб(сменаЗа(и, 30), { знак: true })}</span></span></a>
                  <a class="dc-metric" href="#/fin/accounts" data-reveal>Активы<b>${руб(всегоАктивы)}</b><span class="dc-muted">${активы.length} корзин →</span></a>
                  <a class="dc-metric" href="#/fin/debts" data-reveal>Долги<b>${руб(долги)}</b><span class="dc-muted">кредиты и кредитные карты →</span></a>
                  <a class="dc-metric" href="#/fin/returns" data-reveal>Подушка<b>${руб(к.корзины.подушка)}</b><span class="dc-muted">вклад и накопительный счёт →</span></a>
                </div>
                <div class="quick"><a class="dc-btn ghost" href="#/fin/returns">Доходность</a><a class="dc-btn ghost" href="#/fin/flow">Расходы</a><a class="dc-btn ghost" href="#/fin/ops">Операции</a></div>` + карточка("Капитал по дням", "последний год", график(и, { дней: 365 })) + '<div class="two">' + карточка("Из чего состоит", "нажми — счета корзины", `<table class="click">${д.корзины.map((x) => ({ ...x, v: к.корзины[x.id] || 0 })).filter((x) => Math.abs(x.v) > 0.5).map((x) => `<tr data-href="#/fin/accounts?b=${x.id}"><td>${esc(x.имя)}<span class="sub">${esc(x.про)}</span></td><td class="n">${x.v > 0 && всегоАктивы ? `<span class="share" style="width:${Math.round(x.v / всегоАктивы * 80)}px"></span>` : ""}${руб(x.v)}</td></tr>`).join("")}</table>`) + карточка(`Откуда изменение — ${тек ? месПолн(тек.месяц) : ""}`, "месяц ещё идёт", разбор(тек)) + '</div><div class="two">' + карточка(`Откуда изменение — ${прош ? месПолн(прош.месяц) : ""}`, "прошлый месяц", разбор(прош)) + карточка("Имущество", "квартира, машина — оценка вручную", `${д.имущество.length ? `<table>${д.имущество.map((x, i) => `<tr><td>${esc(x.имя)}${x.с ? `<span class="sub">с ${esc(x.с)}</span>` : ""}</td><td class="n">${вал(x.стоимость, x.код)}</td><td class="n"><button class="link" data-del-asset="${i}" data-name="${esc(x.имя)}">удалить</button></td></tr>`).join("")}</table>` : '<div class="empty">Пока пусто.</div>'}
                  <form class="note-form" id="asset-form"><input id="a-name" placeholder="Что: квартира, машина" autocomplete="off"><input id="a-sum" placeholder="Стоимость" inputmode="decimal" autocomplete="off">
                  <select id="a-cur" class="fin-select"><option>RUB</option><option>USD</option><option>EUR</option></select><input id="a-from" placeholder="С какого дня (ГГГГ-ММ-ДД)" autocomplete="off"><button class="dc-btn" type="submit">Добавить</button></form>`) + '</div><p class="dc-muted note">Всё в рублях по курсу на день. Данные демо выдуманы.</p>',
        после() {
          $("asset-form").onsubmit = async (e) => {
            e.preventDefault();
            const r = await отправить("/api/fin/asset", { имя: $("a-name").value, стоимость: $("a-sum").value, валюта: $("a-cur").value, с: $("a-from").value.trim() || null });
            if (r.ошибка) alert(r.ошибка);
            else показать();
          };
          $("view").onclick = async (e) => {
            const b = e.target.closest("[data-del-asset]");
            if (!b) return;
            if (!confirm("Удалить?")) return;
            await отправить("/api/fin/asset", { действие: "удалить", индекс: b.dataset.delAsset, имя: b.dataset.name });
            показать();
          };
        }
      };
    },
    async "/fin/returns"() {
      const д = await данные();
      const блок = (id) => {
        const р = д.доходность[id];
        if (!р || !р.ряд.length) return "";
        const ф = (v) => вал(v, р.валюта, { знак: true });
        const м = р.месяц;
        return карточка(имяКорзины(д, id), р.валюта === "USD" ? "в долларах" : "в рублях", `
                  <div class="grid4 fin-ret">
                    <div class="dc-metric">${м ? esc(месПолн(м.месяц)) : "Месяц"}<b class="${класс(м?.заработал)}">${м ? ф(м.заработал) : "—"}</b><span class="dc-muted">${пр(м?.доходность)} на капитал</span></div>
                    <div class="dc-metric">12 месяцев<b class="${класс(р.за12.заработал)}">${ф(р.за12.заработал)}</b><span class="dc-muted">${пр(р.за12.доходность)}</span></div>
                    <div class="dc-metric">С начала года<b class="${класс(р.сНачалаГода.заработал)}">${ф(р.сНачалаГода.заработал)}</b><span class="dc-muted">${пр(р.сНачалаГода.доходность)}</span></div>
                    <div class="dc-metric">Всё время<b class="${класс(р.всё.заработал)}">${ф(р.всё.заработал)}</b><span class="dc-muted">${пр(р.всё.доходность)}${р.всё.годовых != null ? ` · ${пр(р.всё.годовых)} годовых` : ""}</span></div>
                  </div>
                  ${столбики(р.ряд.slice(-12), { ключ: "заработал", ссылка: (x) => `#/fin/ops?b=${id}&m=${x.месяц}` })}
                  <p class="note"><a href="#/fin/accounts?b=${id}">Счета корзины →</a></p>
                  <table class="fin-month click"><tr><th>Месяц</th><th class="n">Было</th><th class="n">Внесено</th><th class="n">Стало</th><th class="n">Заработал</th><th class="n">%</th></tr>
                  ${р.ряд.slice(-12).reverse().map((x) => `<tr data-href="#/fin/ops?b=${id}&m=${x.месяц}"><td>${esc(мес(x.месяц))}</td><td class="n">${вал(x.начало, р.валюта)}</td><td class="n">${вал(x.внесено, р.валюта, { знак: true })}</td><td class="n">${вал(x.конец, р.валюта)}</td><td class="n ${класс(x.заработал)}">${ф(x.заработал)}</td><td class="n">${пр(x.доходность)}</td></tr>`).join("")}</table>`);
      };
      const ref = д.ориентиры;
      const итоги = ref && Object.entries(ref.returns).map(([id, r]) => `<a class="quest task-row" href="#/fin/accounts?b=${encodeURIComponent(id)}"><span>${esc(имяКорзины(д, id))}
                <small class="sub">До вычета инфляции · ${пр(r.nominal / 100)}</small></span>
                <b class="${класс(r.real)}">${пр(r.real / 100)}</b></a>`).join("");
      const ориентир = карточка(
        "Доходность после инфляции",
        ref ? "12 месяцев по " + esc(месПолн(ref.month)) : "",
        ref ? `<p>Инфляция за год · ${percent(ref.inflation, { digits: 2 })} · Ключевая ставка на конец месяца · ${percent(ref.rate, { digits: 2 })}</p>
                ${итоги || "<p>Пока нет рублёвых корзин с полными данными за год.</p>"}
                <p class="dc-muted note">Сравнение только для рублёвых корзин за 12 полных месяцев. Ставка приведена для справки.
                ${ref.stale ? "Не удалось обновить данные. Показана последняя выгрузка." : ""}</p>` : "<p>Данные пока недоступны.</p>",
        'id="benchmark"'
      );
      return {
        заголовок: "Доходность. <span>Сколько заработали деньги — без учёта пополнений и выводов.</span>",
        крошки,
        html: деньгиРаботают.html(д) + insights.returns(д) + ориентир + ["инвестиции", "подушка", "валюта"].map(блок).join("") + '<p class="dc-muted note">Заработал = стало − было − внесено. «Внесено» — переводы с других счетов и выводы (минус). Процент — на средний капитал месяца с учётом того, когда деньги пришли (метод Дитца); за год — цепочкой по месяцам.</p>',
        после() {
          деньгиРаботают.bind(д);
        }
      };
    },
    async "/fin/flow"() {
      const д = await данные();
      const ряд = д.поМесяцам.filter((x2) => x2.доход || x2.расход);
      const выбран = new URLSearchParams(location.hash.split("?")[1] || "").get("m") || ряд.at(-1)?.месяц;
      const x = ряд.find((r) => r.месяц === выбран) || ряд.at(-1);
      const кат = Object.entries(x?.поКатегориям || {}).filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]);
      const max = кат[0]?.[1] || 1;
      const средние = (k) => {
        const п = ряд.filter((r) => r.месяц < x.месяц).slice(-6);
        return п.length ? п.reduce((s, r) => s + (r.поКатегориям[k] || 0), 0) / п.length : null;
      };
      return {
        заголовок: "Доходы и расходы. <span>Без переводов между своими счетами.</span>",
        крошки,
        html: `<div class="seg filters fin-months">${ряд.slice(-12).map((r) => `<button data-m="${r.месяц}" class="${r.месяц === x.месяц ? "on" : ""}">${esc(мес(r.месяц))}</button>`).join("")}</div><div class="grid4">
                  <div class="fhero dc-layer" data-reveal><small>${esc(месПолн(x.месяц))}</small><b class="dc-big ${класс(x.отложил)}" data-money>${x.отложил < 0 ? "−" : "+"}${цел(x.отложил)}${NB}₽</b><span>отложил${x.нормаСбережений != null ? ` · ${пр(x.нормаСбережений).replace("+", "")} дохода` : ""}</span></div>
                  <div class="dc-metric" data-reveal>Доходы<b>${руб(x.всегоДоход)}</b><span class="dc-muted">капитал ${руб(x.капитал)} · работа ${руб(x.доход)}</span></div>
                  <div class="dc-metric" data-reveal>Расходы<b>${руб(x.расход)}</b><span class="dc-muted">возвраты учтены: ${руб(x.возврат)}</span></div>
                  <div class="dc-metric" data-reveal>Капитал изменился<b class="${класс(x.изменение)}">${руб(x.изменение, { знак: true })}</b><span class="dc-muted">с курсами и прочим</span></div>
                </div>` + insights.subscriptions(д) + карточка("Расходы по категориям", "нажми — операции и история категории", кат.length ? `<table class="fin-cats click">${кат.map(([k, v]) => {
          const ср = средние(k);
          return `<tr data-href="#/fin/cat?c=${encodeURIComponent(k)}&m=${x.месяц}"><td>${esc(k)}</td><td class="n"><span class="share" style="width:${Math.round(v / max * 120)}px"></span>${руб(v)}${ср != null ? `<span class="sub">обычно ${руб(ср)}</span>` : ""}</td></tr>`;
        }).join("")}</table>` : '<div class="empty">Расходов нет.</div>') + карточка("Доходы", "работа и прочее; заработок капитала — в «Доходности»", Object.keys(x.доходыПоКатегориям || {}).length || x.капитал ? `<table class="fin-cats click">${Object.entries(x.доходыПоКатегориям || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr data-href="#/fin/cat?c=${encodeURIComponent(k)}&m=${x.месяц}"><td>${esc(k)}</td><td class="n">${руб(v)}</td></tr>`).join("")}${x.капитал ? `<tr data-href="#/fin/returns"><td>Заработал капитал</td><td class="n ${класс(x.капитал)}">${руб(x.капитал, { знак: true })}</td></tr>` : ""}</table>` : '<div class="empty">Доходов нет.</div>') + '<div class="two">' + карточка("Расходы по месяцам", "нажми — месяц", столбики(ряд.slice(-12), { ключ: "расход", ссылка: (r) => "#/fin/flow?m=" + r.месяц })) + карточка("Отложил по месяцам", "доходы − расходы", столбики(ряд.slice(-12), { ключ: "отложил", ссылка: (r) => "#/fin/flow?m=" + r.месяц })) + '</div><p class="dc-muted note">Доход в категории, где ты обычно тратишь (например, «Еда вне дома»), считается возвратом и уменьшает расходы. Доходы = работа и прочее + заработок капитала (фонды и проценты); подробно по корзинам — в «Доходности».</p>',
        после() {
          document.querySelector(".fin-months").onclick = (e) => {
            const b = e.target.closest("[data-m]");
            if (b) location.hash = "#/fin/flow?m=" + b.dataset.m;
          };
        }
      };
    },
    async "/fin/budget"() {
      const д = await данные();
      const б = д.бюджет;
      const строки = б?.строки || [];
      const всегоП = строки.reduce((s, x) => s + x.план, 0), всегоФ = строки.reduce((s, x) => s + x.факт, 0);
      const подушка = д.капитал.корзины.подушка || 0;
      const ср = д.поМесяцам.slice(-7, -1);
      const расходМес = ср.length ? ср.reduce((s, x) => s + x.расход, 0) / ср.length : null;
      return {
        заголовок: "Бюджет и планы. <span>План и факт по категориям, плановые платежи.</span>",
        крошки,
        html: `<div class="grid4">
                  <div class="fhero dc-layer" data-reveal><small>Бюджет ${б ? esc(месПолн(б.месяц)) : ""}</small><b class="dc-big" data-money>${цел(всегоФ)}${NB}₽</b><span>из <span data-money>${цел(всегоП)} ₽</span> · ${всегоП ? пр(всегоФ / всегоП).replace("+", "") : "—"}</span></div>
                  <div class="dc-metric" data-reveal>Осталось<b class="${класс(всегоП - всегоФ)}">${руб(всегоП - всегоФ)}</b><span class="dc-muted">по категориям с планом</span></div>
                  <div class="dc-metric" data-reveal>Подушка<b>${руб(подушка)}</b><span class="dc-muted">${расходМес ? `на ${String(Math.round(подушка / расходМес * 10) / 10).replace(".", ",")} мес. расходов` : ""}</span></div>
                  <div class="dc-metric" data-reveal>Тратишь в месяц<b>${руб(расходМес)}</b><span class="dc-muted">среднее за полгода</span></div>
                </div>` + insights.funds(д, расходМес) + карточка("По категориям", "план и факт по операциям", строки.length ? `<table class="fin-cats click">${строки.map((x) => `<tr data-href="#/fin/cat?c=${encodeURIComponent(x.категория)}&m=${б.месяц}"><td>${esc(x.категория)}</td><td class="n"><span class="share ${x.факт > x.план ? "over" : ""}" style="width:${Math.round(Math.min(1.2, x.факт / (x.план || 1)) * 100)}px"></span>${руб(x.факт)}<span class="sub">из ${руб(x.план)}${x.факт > x.план ? " · перерасход" : ""}</span></td></tr>`).join("")}</table>` : '<div class="empty">Бюджетов нет.</div>') + карточка("Плановые платежи", "ближайшие", д.планы.length ? `<table>${д.планы.map((p) => `<tr><td>${esc(датаКор(p.день))}<span class="sub">${esc(p.счёт || "")}</span></td><td>${esc(p.кто || p.категория || p.коммент || "")}</td><td class="n ${класс(p.сумма)}">${руб(p.сумма, { знак: true })}</td></tr>`).join("")}</table>` : '<div class="empty">Плановых платежей нет.</div>'),
        после() {
          insights.bindReserve(д, расходМес);
        }
      };
    },
    async "/fin/debts"() {
      const д = await данные();
      const долги = д.счета.filter((с) => с.корзина === "долги" && с.остаток < -0.5);
      const мне = д.счета.filter((с) => с.корзина === "мнедолжны" && с.остаток > 0.5);
      const процМес = долги.reduce((s, с) => s + (с.ставка ? -с.руб * с.ставка / 100 / 12 : 0), 0);
      return {
        заголовок: "Кредиты и долги. <span>Сколько должен ты и сколько должны тебе.</span>",
        крошки,
        html: `<div class="grid4">
                  <div class="fhero dc-layer" data-reveal><small>Должен</small><b class="dc-big" data-money>${цел(долги.reduce((s, с) => s + с.руб, 0))}${NB}₽</b><span>${долги.length} счетов</span></div>
                  <div class="dc-metric" data-reveal>Проценты в месяц<b>${руб(процМес)}</b><span class="dc-muted">примерно, по ставкам счетов</span></div>
                  <div class="dc-metric" data-reveal>Должны мне<b>${руб(мне.reduce((s, с) => s + с.руб, 0))}</b><span class="dc-muted">${мне.length ? "" : "никто"}</span></div>
                  <div class="dc-metric" data-reveal>Самый дорогой<b style="font-size:20px">${esc(долги.filter((с) => с.ставка).sort((a, b) => b.ставка - a.ставка)[0]?.имя || "—")}</b><span class="dc-muted">${долги.filter((с) => с.ставка).sort((a, b) => b.ставка - a.ставка)[0]?.ставка ? String(долги.filter((с) => с.ставка).sort((a, b) => b.ставка - a.ставка)[0].ставка).replace(".", ",") + "% годовых — гасить первым" : ""}</span></div>
                </div>` + insights.loans(д) + карточка("Кредиты и кредитные карты", "по сумме долга", долги.length ? `<table class="click">${долги.sort((a, b) => a.руб - b.руб).map((с) => `<tr data-href="#/fin/account/${с.id}"><td>${esc(с.имя)}<span class="sub">${с.ставка ? String(с.ставка).replace(".", ",") + "% годовых" : "ставка не указана"}${с.лимит ? ` · лимит ${цел(с.лимит)} ₽` : ""}</span></td><td class="n">${руб(с.руб)}${с.ставка ? `<span class="sub">≈ ${руб(-с.руб * с.ставка / 100 / 12)} процентов в мес.</span>` : ""}</td></tr>`).join("")}</table>` : '<div class="empty">Долгов нет.</div>') + карточка("Мне должны", "кому одолжил", мне.length ? `<table class="click">${мне.map((с) => `<tr data-href="#/fin/account/${с.id}"><td>${esc(с.имя)}</td><td class="n">${руб(с.руб)}</td></tr>`).join("")}</table>` : '<div class="empty">Никто.</div>'),
        после() {
          insights.bind(д);
        }
      };
    },
    async "/fin/cat"() {
      const п = new URLSearchParams(location.hash.split("?")[1] || "");
      const кат = п.get("c") || "";
      const месяц = п.get("m") || "";
      const [д, список] = await Promise.all([данные(), api(`/api/fin/ops?cat=${encodeURIComponent(кат)}&month=${encodeURIComponent(месяц)}`)]);
      const ряд = д.поМесяцам.slice(-12).map((x) => ({ месяц: x.месяц, v: (x.поКатегориям[кат] || 0) + (x.доходыПоКатегориям?.[кат] || 0) }));
      const тек = ряд.find((x) => x.месяц === месяц)?.v || 0;
      const пред = ряд.filter((x) => x.месяц < месяц).slice(-6);
      const ср = пред.length ? пред.reduce((s, x) => s + x.v, 0) / пред.length : null;
      const крупные = список.filter((o) => o.вид !== "перевод").slice().sort((a, b) => (b.расход || b.приход) - (a.расход || a.приход)).slice(0, 3);
      return {
        заголовок: `${esc(кат)}. <span>${месяц ? esc(месПолн(месяц)) : "за всё время"}</span>`,
        крошки: [["#/fin", "Капитал"], ["#/fin/flow" + (месяц ? "?m=" + месяц : ""), "Доходы и расходы"]],
        html: `<div class="grid4">
                  <div class="fhero dc-layer" data-reveal><small>${месяц ? esc(месПолн(месяц)) : "Итого"}</small><b class="dc-big" data-money>${цел(тек)}${NB}₽</b><span>${список.length} операций</span></div>
                  <div class="dc-metric" data-reveal>Обычно в месяц<b>${руб(ср)}</b><span class="dc-muted">среднее за полгода до этого</span></div>
                  <div class="dc-metric" data-reveal>Разница<b class="${ср != null ? тек > ср ? "dc-down" : "dc-up" : ""}">${ср != null ? руб(тек - ср, { знак: true }) : "—"}</b><span class="dc-muted">к обычному</span></div>
                  <div class="dc-metric" data-reveal>Крупнейшая<b>${крупные[0] ? руб(крупные[0].расход || крупные[0].приход) : "—"}</b><span class="dc-muted">${esc(крупные[0]?.кто || крупные[0]?.коммент || "")}</span></div>
                </div>` + карточка("По месяцам", "нажми — месяц", столбики(ряд, { ключ: "v", ссылка: (x) => `#/fin/cat?c=${encodeURIComponent(кат)}&m=${x.месяц}` })) + карточка("Операции", "нажми — подробности", списокОпераций(список))
      };
    },
    async "/fin/ops"() {
      const п = new URLSearchParams(location.hash.split("?")[1] || "");
      const список = await api(`/api/fin/ops?q=${encodeURIComponent(п.get("q") || "")}&month=${encodeURIComponent(п.get("m") || "")}&b=${encodeURIComponent(п.get("b") || "")}&cat=${encodeURIComponent(п.get("c") || "")}`);
      const д = await данные();
      const фильтр = [п.get("b") && имяКорзины(д, п.get("b")), п.get("c"), п.get("m") && (/^\d{4}-\d{2}-\d{2}$/.test(п.get("m")) ? п.get("m").split("-").reverse().join(".") : месПолн(п.get("m")))].filter(Boolean);
      return {
        заголовок: `Операции. <span>${фильтр.length ? esc(фильтр.join(" · ")) : "Банки и наличные."}</span>`,
        крошки,
        html: (фильтр.length ? '<p class="note"><a href="#/fin/ops">← все операции</a></p>' : "") + `<form class="search" id="ops-form"><input id="ops-q" value="${esc(п.get("q") || "")}" placeholder="Категория, магазин, счёт, комментарий" autocomplete="off"></form>` + карточка("Последние", `${список.length}${список.length >= 300 ? "+" : ""}`, списокОпераций(список)),
        после() {
          $("ops-form").onsubmit = (e) => {
            e.preventDefault();
            location.hash = "#/fin/ops?q=" + encodeURIComponent($("ops-q").value.trim());
          };
        }
      };
    }
  };
  function списокОпераций(список) {
    if (!список.length) return '<div class="empty">Ничего не нашёл.</div>';
    return `<div class="ops">${список.map((o) => {
      const сумма = o.вид === "перевод" ? `${вал(o.расход, o.валютаРасхода)}` : o.приход > 0 ? `<span class="dc-up">${вал(o.приход, o.валютаПрихода, { знак: true })}</span>` : вал(-o.расход, o.валютаРасхода);
      const что = o.вид === "перевод" ? `${esc(o.из)} → ${esc(o.в)}` : esc(o.кто || o.категория || o.коммент || "—");
      const подпись = o.вид === "перевод" ? "перевод" : [o.категория, o.приход > 0 ? o.в : o.из].filter(Boolean).map(esc).join(" · ");
      const счётId = o.приход > 0 && o.вид !== "перевод" ? o.inAcc : o.outAcc;
      return `<details class="op"><summary><span class="what">${что}<span class="sub">${esc(датаКор(o.день))} · ${подпись}</span></span><span class="sum">${сумма}</span></summary>
              <div class="op-more">
                ${o.вид === "перевод" ? `<div>Списано: <a href="#/fin/account/${o.outAcc}">${esc(o.из)}</a> ${вал(o.расход, o.валютаРасхода)}</div><div>Зачислено: <a href="#/fin/account/${o.inAcc}">${esc(o.в)}</a> ${вал(o.приход, o.валютаПрихода)}</div>` : `<div>Счёт: <a href="#/fin/account/${счётId}">${esc(o.приход > 0 ? o.в : o.из)}</a></div>`}
                ${o.категория ? `<div>Категория: <a href="#/fin/cat?c=${encodeURIComponent(o.категория)}&m=${o.день.slice(0, 7)}">${esc(o.категория)}</a></div>` : ""}
                ${o.кто ? `<div>Кому / от кого: ${esc(o.кто)}</div>` : ""}
                ${o.коммент ? `<div>Комментарий: ${esc(o.коммент)}</div>` : ""}
                <div class="dc-muted">${esc({ "внешний перевод": "перевод, исключён из дохода", перевод: "перевод между своими счетами", доход: "доход", расход: "расход", возврат: "возврат", "капитал+": "заработок капитала", "капитал−": "убыток капитала", корректировка: "корректировка остатка" }[o.вид] || o.вид)}</div>
              </div></details>`;
    }).join("")}</div>`;
  }
  async function страницаСчёта(id) {
    const [с, д] = await Promise.all([api("/api/fin/account/" + id), данные()]);
    if (с.ошибка) return { заголовок: "Нет такого счёта", html: "" };
    return {
      заголовок: `${esc(с.имя)} <span>${esc(имяКорзины(д, с.корзина))}</span>`,
      крошки: [["#/fin", "Финансы"], ["#/fin/accounts", "Счета"]],
      html: `<div class="grid4"><div class="fhero dc-layer" data-reveal><small>Остаток</small><b class="dc-big" data-money>${с.остаток < 0 ? "−" : ""}${цел(с.остаток)}${NB}${{ RUB: "₽", USD: "$", EUR: "€" }[с.код] || с.код}</b><span>${с.код !== "RUB" ? руб(с.руб) : ""}${с.ставка ? ` · ${String(с.ставка).replace(".", ",")}% годовых` : ""}</span></div>
              <div class="dc-metric" data-reveal>Корзина<b style="font-size:18px"><select id="bucket" class="fin-select">${д.корзины.map((k) => `<option value="${k.id}" ${k.id === с.корзинаБаза ? "selected" : ""}>${esc(k.имя)}</option>`).join("")}</select></b><span class="dc-muted">${с.вручную ? "выбрано вручную" : "определено автоматически"}</span></div></div>` + (с.ряд?.length > 1 ? карточка("Остаток по дням", "последний год", график(с.ряд, { дней: 400 })) : "") + карточка("Операции", `последние ${с.операции.length}`, списокОпераций(с.операции)),
      после() {
        $("bucket").onchange = async (e) => {
          await отправить("/api/fin/bucket", { id, корзина: e.target.value });
          кеш = null;
          показать();
        };
      }
    };
  }
  return { страницы, страницаСчёта, сброситьКеш() {
    кеш = null;
  } };
}
