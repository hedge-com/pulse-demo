import "./appearance.js";
import { instagramArea, bindInstagram } from "./instagram-inbox.js";
import { startUsage } from "../demo/usage.js";
import { discussionCard, accountLink } from "./social-insights.js";
import { socialOverview } from "./social-overview.js";
import { overview } from "./dashboard.js";
import { страницыОбзора } from "./sources.js";
import { список as списокДня } from "./day.js";
import { экранТелефона } from "../demo/iphone.js";
import { задачиUI } from "./tasks.js";
import { lineChart, mini, bindBars } from "./charts.js";
import { pullToRefresh } from "./pull.js";
import { percent } from "../lib/format.js";
import { initMotion } from "../lib/motion.js";
import { hideSums, initPrivacy } from "../lib/privacy.js";
import { страницыФинансов } from "./fin.js";
import { страницыЖизни, здоровьеНаГлавной } from "./life.js";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const NB = " ";
const int = (n) => n == null ? "—" : String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
const дата = (мс) => new Date(мс).toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: "Europe/Moscow" });
const датаВремя = (мс) => new Date(мс).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
const деньКор = (д) => {
  const [, m, dd] = д.split("-");
  return `${+dd}.${m}`;
};
const сумма = (xs) => xs.reduce((a, b) => a + b, 0);
const пр = (a, b) => b ? percent(100 * a / b, { digits: 0 }) : "—";
const карточка = (заголовок, подзаголовок, тело, attrs = "") => `<div class="dc-card" data-reveal ${attrs}><h3 class="dc-h small">${заголовок} <span>${подзаголовок || ""}</span></h3>${тело}</div>`;
const ПОРЯДОК = ["Реклама", "Threads", "Инстаграм", "Гайды", "без метки"];
const ОТТЕНОК = [1, 0.7, 0.48, 0.32, 0.16, 0.1];
const ИМЕНА_ГАЙДОВ = { start: "Первые растения: с чего начать", light: "Свет дома без лишних трат", winter: "Как балкон зимует" };
const краткоГайд = (g) => ({ start: "Первые растения", light: "Свет", winter: "Зимовка" })[g] || g;
const ИСТОЧНИК_ГАЙДА = { channel: "канал", ads: "реклама", threads: "Threads", insta: "Инстаграм", other: "другое" };
const имяИсточникаГайда = (s) => /^ref_/.test(s || "") ? "по пересылке" : ИСТОЧНИК_ГАЙДА[s] || s || "без метки";
const ПЛОЩАДКА = { telegram: "Telegram", threads: "Threads" };
let дней = 30;
let данные = null;
const loadApi = async (путь) => {
  const response = await fetch(путь, { cache: "no-store", signal: AbortSignal.timeout(25e3) });
  if (response.status >= 500) throw new Error("Сервер временно недоступен");
  return response.json();
};
const inflight = /* @__PURE__ */ new Map();
const api = (path) => {
  if (!inflight.has(path)) inflight.set(path, loadApi(path).finally(() => inflight.delete(path)));
  return inflight.get(path);
};
const загрузитьСвод = async () => {
  данные = await api(`/api/social?days=${дней}`);
  return данные;
};
const отправить = (путь, тело) => fetch(путь, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(тело) }).then((r) => {
  кешСтраниц.clear();
  return r.json();
});
const МЕТКИ = ["горячий", "клиент", "партнёр", "эксперт", "не беспокоить"];
function оценка(в, к) {
  if (!в) return '<span class="dc-muted">—</span>';
  const кл = /лет|выше|хорош/i.test(в) ? "dc-up" : /ниже|провал|слаб/i.test(в) ? "dc-down" : "dc-muted";
  return `<span class="${кл}">${esc(в)}</span>${к != null ? `<span class="sub">×${String(Math.round(к * 100) / 100).replace(".", ",")} к обычному</span>` : ""}`;
}
function таблицаПостов(п) {
  if (!п.length) return '<div class="empty">Постов за период нет.</div>';
  return '<table class="click"><tr><th>Пост</th><th>Где</th><th class="n">Просмотры</th><th class="n">Реакции</th><th class="n">Ответы</th><th>Оценка</th></tr>' + п.map((x) => `
      <tr data-href="#/post/${x.id}"><td class="posts-text">${esc(x.текст || "без текста")}<span class="sub">${дата(x.когда)}${x.замер ? " · замер через " + esc(x.замер) : ""}</span></td>
      <td class="dc-muted">${ПЛОЩАДКА[x.площадка] || x.площадка}</td>
      <td class="n">${int(x.просмотры)}</td><td class="n">${int(x.реакции)}</td><td class="n">${int(x.ответы)}</td><td>${оценка(x.оценка, x.кМедиане)}</td></tr>`).join("") + "</table>";
}
function линииПодписчиков(р, ключи) {
  if (р.length < 2) return '<div class="empty">Мало данных.</div>';
  const п = р.at(-1);
  const series = ключи.slice().reverse().map(([k]) => ({ name: k === "telegram" ? "Telegram" : "Threads", values: р.map((x) => x[k]) }));
  return `${lineChart(р.map((x) => x.день), series)}
      <div class="line-legend">${ключи.map(([к, ц]) => `<span style="color:${ц}">● ${к === "telegram" ? "Telegram" : "Threads"} ${int(п[к])}</span>`).join("")}<span>${деньКор(р[0].день)} — ${деньКор(п.день)}</span></div>`;
}
function порядокИсточников(все) {
  const к = Object.keys(все);
  return [...ПОРЯДОК.filter((x) => к.includes(x)), ...к.filter((x) => !ПОРЯДОК.includes(x))];
}
function графикВступлений(д) {
  const дни = д.вступления.поДням;
  const ист = порядокИсточников(д.вступления.поИсточникам);
  const оттенок = (k) => ОТТЕНОК[Math.min(ист.indexOf(k), ОТТЕНОК.length - 1)];
  if (!дни.length) return '<div class="empty">Вступлений за период нет.</div>';
  const все = [];
  for (let t = Date.parse(дни[0].день); t <= Date.parse(дни.at(-1).день); t += 864e5) {
    const день = new Date(t).toISOString().slice(0, 10);
    все.push(дни.find((x) => x.день === день) || { день, пришли: 0, ушли: 0, источники: {} });
  }
  const макс = Math.max(1, ...все.map((x) => x.пришли));
  return `<div class="legend">${ист.map((k) => `<span><i style="opacity:${оттенок(k)}"></i>${esc(k)}</span>`).join("")}</div>
      <div class="bars">${все.map((x) => {
    const tip = `${деньКор(x.день)}: пришли ${x.пришли}, ушли ${x.ушли}` + ист.filter((k) => x.источники[k]).map((k) => `
${k}: ${x.источники[k]}`).join("");
    return `<div class="col" data-tip="${esc(tip)}">${ист.filter((k) => x.источники[k]).map((k) => `<i style="height:${100 * x.источники[k] / макс}%;opacity:${оттенок(k)}"></i>`).join("")}</div>`;
  }).join("")}</div>
      <div class="axis"><span>${деньКор(все[0].день)}</span><span>больше всего за день: ${макс}</span><span>${деньКор(все.at(-1).день)}</span></div>`;
}
function источникДляСсылки(s) {
  const t = s.toLowerCase();
  if (t === "без метки") return "органика или неразмеченная ссылка";
  if (/^threads|тредс/.test(t)) return "Threads";
  if (/инст|insta/.test(t)) return "Инстаграм";
  if (/^реклама/.test(t)) return "реклама";
  if (/^гайд|^guide/.test(t)) return "гайд";
  return "";
}
function таблицаИсточников(д) {
  const ссылки = Object.entries(д.вступления.поСсылкам).sort((a, b) => b[1] - a[1]);
  const всего = сумма(ссылки.map((x) => x[1])) || 1, макс = ссылки[0]?.[1] || 1;
  return '<table><tr><th>Ссылка</th><th>Источник</th><th class="n">Людей</th></tr>' + ссылки.map(([с, n]) => `<tr><td><span class="share" style="width:${Math.max(4, 60 * n / макс)}px"></span>${esc(с)}</td><td class="dc-muted">${esc(источникДляСсылки(с))}</td><td class="n">${int(n)} <span class="dc-muted">${пр(n, всего)}</span></td></tr>`).join("") + "</table>";
}
function таблицаРекламы(д, { кратко = false } = {}) {
  const р = д.реклама;
  const ош = д.выгрузкаРекламы?.ошибка;
  if (!р || !р.ссылки.length) return `<div class="empty">${ош ? esc(ош) : "Переходов по рекламным ссылкам за период нет."}</div>`;
  return '<table><tr><th>Ссылка / креатив</th><th class="n">Переходы</th><th class="n">Подписались</th><th class="n">Конверсия</th><th class="n">Отписались</th><th class="n">Читали гайд</th></tr>' + р.ссылки.map((с) => `<tr><td><b style="font-weight:600">${esc(с.имя)}</b></td><td class="n">${int(с.переходов)}</td><td class="n">${int(с.подписались)}</td><td class="n">${пр(с.подписались, с.переходов)}</td><td class="n">${int(с.отписались)}</td><td class="n">${int(с.читалиГайд)}</td></tr>` + (кратко ? "" : с.креативы.map((к) => `<tr><td style="padding-left:28px">${esc(к.креатив === "без метки" ? "без метки креатива" : к.креатив)}${к.объявления.length ? `<span class="sub">объявл. ${к.объявления.map((x) => "…" + esc(x.slice(-6))).join(", ")}</span>` : ""}</td><td class="n">${int(к.переходов)}</td><td class="n">${int(к.подписались)}</td><td class="n">${пр(к.подписались, к.переходов)}</td><td class="n dc-muted">${int(к.отписались)}</td><td class="n dc-muted">${int(к.читалиГайд)}</td></tr>`).join(""))).join("") + "</table>" + (кратко ? "" : '<p class="dc-muted note">Расходов здесь нет: они видны только в рекламном кабинете. «Отписались» — из подписавшихся за период.</p>');
}
function таблицаЛюдей(список, { лимит = 200 } = {}) {
  const р = список.slice(0, лимит);
  if (!р.length) return '<div class="empty">Пока никого.</div>';
  return '<table class="click"><tr><th>Человек</th><th>Откуда</th><th>В канале</th><th>Гайды</th><th class="n">Привёл</th></tr>' + р.map((x) => {
    const кто = esc(x.имя || (x.ник ? "@" + x.ник : "id " + x.id)) + (x.ник ? `<span class="sub">@${esc(x.ник)}</span>` : "");
    const гайды = Object.entries(x.гайды || {}).map(([g, v]) => `${esc(краткоГайд(g))}: до ${v.глубина} разд.${v.файл ? ", файл" : ""}`).join("<br>") || (x.читалС ? `открыл ${дата(x.читалС)}${x.хочетСледующий ? '<span class="sub">хочет следующий</span>' : ""}` : '<span class="dc-muted">—</span>');
    if (x.ответовThreads && !x.id) return `<tr data-href="#/who/${encodeURIComponent(x.ник)}"><td>${кто}</td><td>Threads</td><td class="dc-muted">—</td><td class="dc-muted">ответов в Threads: ${int(x.ответовThreads)}</td><td></td></tr>`;
    const откуда = x.источникГайда ? "гайд: " + имяИсточникаГайда(x.источникГайда) + (x.источник ? ` → канал: ${x.источник}` : "") : x.источник || "—";
    const куда = x.id ? `#/person/${x.id}` : `#/who/${encodeURIComponent(x.ник)}`;
    return `<tr data-href="${куда}"><td>${кто}</td><td>${esc(откуда)}</td>
          <td>${x.вКанале === true ? "да" + (x.пришёл ? `<span class="sub">с ${дата(x.пришёл)}</span>` : "") : x.вКанале === false ? '<span class="dc-down">ушёл</span>' : '<span class="dc-muted">нет</span>'}</td>
          <td>${гайды}</td><td class="n">${x.привёл || ""}</td></tr>`;
  }).join("") + "</table>" + (список.length > лимит ? `<p class="dc-muted note">Показаны ${лимит} из ${int(список.length)}. Найди через поиск.</p>` : "");
}
function метрики(д) {
  const tg = д.подписчики.filter((x) => x.telegram != null).map((x) => x.telegram);
  const th = д.подписчики.filter((x) => x.threads != null).map((x) => x.threads);
  const пришли = сумма(д.вступления.поДням.map((x) => x.пришли)), ушли = сумма(д.вступления.поДням.map((x) => x.ушли));
  const рост = (tg.at(-1) ?? 0) - (tg[0] ?? 0);
  const чт = д.гайды.читатели || { всего: 0, подписались: 0 };
  return `<div class="grid4">
      <a class="fhero dc-layer dc-glow" data-reveal href="#/telegram"><small>Telegram-канал</small>
        <b class="dc-big" data-count="${tg.at(-1) ?? 0}" data-format="int">${int(tg.at(-1))}</b>
        <span>${рост >= 0 ? '<span class="dc-up">▲ ' + int(рост) + "</span>" : '<span class="dc-down">▼ ' + int(-рост) + "</span>"} за ${д.дней} дней</span>
        ${tg.length > 1 ? mini(д.подписчики.filter((x) => x.telegram != null), "telegram", "Telegram") : ""}</a>
      <a class="dc-metric hero" data-reveal href="#/telegram">Пришли в канал<b data-count="${пришли}" data-format="int">${int(пришли)}</b>
        <span class="dc-muted">ушли ${int(ушли)} · удержали ${пр(пришли - ушли, пришли)}</span>
        ${д.вступления.поДням.length > 1 ? mini(д.вступления.поДням, "пришли", "Пришли") : ""}</a>
      <a class="dc-metric" data-reveal href="#/threads">Threads<b data-count="${th.at(-1) ?? 0}" data-format="int">${int(th.at(-1))}</b>
        <span class="dc-muted">${th.length ? (th.at(-1) - th[0] >= 0 ? "+" : "−") + int(Math.abs(th.at(-1) - th[0])) + " за период" : "нет данных"}</span>
        ${th.length > 1 ? mini(д.подписчики.filter((x) => x.threads != null), "threads", "Threads") : ""}</a>
      <a class="dc-metric" data-reveal href="#/guides">Читали гайды<b data-count="${чт.всего}" data-format="int">${int(чт.всего)}</b>
        <span class="dc-muted">${чт.всего ? "подписались на канал " + int(чт.подписались) + " · " + пр(чт.подписались, чт.всего) : "выгрузки ещё нет"}</span></a>
    </div>`;
}
const комментарииThreads = (к) => !к ? '<div class="empty">Замеров пока нет.</div>' : !к.всего ? '<div class="empty">За период комментариев нет.</div>' : `<table><tr><th>Комментарий</th><th class="n">Просмотры</th><th class="n">Лайки</th><th class="n">Ответы</th></tr>${к.список.map((x) => {
  const текст = esc(x.текст || "Без текста");
  return `<tr><td class="posts-text">${текст}<span class="sub">${датаВремя(x.когда)}</span></td>
          <td class="n">${int(x.просмотры)}</td><td class="n">${int(x.реакции)}</td><td class="n">${int(x.ответы)}</td></tr>`;
}).join("")}</table>`;
const телефон = экранТелефона({ api, esc, карточка, $, показать });
const дела = задачиUI({ $, esc, карточка, api, отправить, показать });
const разделы = {
  "/tasks": дела.страница,
  async "/social"() {
    const [д, посты, activity, blog] = await Promise.all([
      загрузитьСвод(),
      api(`/api/posts?days=${дней}&compare=1`),
      api(`/api/social/activity?days=${дней}`).catch(() => null),
      fetch("/api/social/morning", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).catch(() => null)
    ]);
    return socialOverview(д, посты.текущие ?? посты, {
      previous: посты.предыдущие,
      activity,
      blog,
      respond: (body) => отправить("/api/social/idea", body),
      dateTime: датаВремя,
      sourceTable: () => таблицаИсточников(д),
      adTable: () => таблицаРекламы(д),
      people: () => таблицаЛюдей(д.люди, { лимит: 10 }),
      joinChart: () => графикВступлений(д)
    });
  },
  async "/telegram"() {
    const период = дней;
    const читать = (от) => api(`/api/discussion?days=${период}&offset=${от}`);
    const [д, п, группа] = await Promise.all([загрузитьСвод(), api(`/api/posts?platform=telegram&days=${период}`), читать(0).catch(() => null)]);
    const сообщения = (список) => список.map((x) => {
      const кто = x.свой ? "ты" : x.автор > 0 ? `<a href="#/person/${Number(x.автор)}">${esc(x.имя)}</a>` : esc(x.имя);
      return `<div class="comment${x.свой ? " own" : ""}"><div class="who">${кто}<span>${x.пост ? `<a href="#/post/${Number(x.пост)}">Пост</a> · ` : ""}${датаВремя(x.когда)}</span></div><div>${esc(x.текст || "Без текста")}</div></div>`;
    }).join("");
    const лента = группа?.сообщения?.length ? `<div class="comments" id="discussion">${сообщения(группа.сообщения)}</div>` + (группа.всего > группа.сообщения.length ? '<button class="dc-btn ghost" id="older">Показать ещё</button>' : "") : `<div class="empty">${группа?.сообщения ? "За выбранный период сообщений нет." : "Не удалось загрузить обсуждение."}</div>`;
    const tg = д.подписчики.filter((x) => x.telegram != null);
    return {
      заголовок: "Telegram. <span>Канал, подписки, посты.</span>",
      крошки: [["#/social", "Соцсети"]],
      html: '<div class="two">' + карточка("Подписчики канала", "по дням", линииПодписчиков(tg, [["telegram", "var(--accent)"]])) + карточка("Источники подписок", "по пригласительным ссылкам", таблицаИсточников(д)) + "</div>" + карточка("Пришли по дням", "по источникам", графикВступлений(д)) + карточка("Посты канала", `${п.length} за ${дней} дней · клик — подробно`, таблицаПостов(п)) + карточка("Комментарии и переписка в группе", группа?.всего ? `${int(группа.всего)} за ${период} дней` : "", лента),
      после() {
        const кнопка = $("older"), список = $("discussion");
        if (!кнопка) return;
        кнопка.onclick = async () => {
          кнопка.disabled = true;
          try {
            const ещё = await читать(список.childElementCount);
            список.insertAdjacentHTML("beforeend", сообщения(ещё.сообщения));
            if (!ещё.сообщения.length || список.childElementCount >= ещё.всего) кнопка.remove();
            else кнопка.textContent = "Показать ещё";
          } catch {
            кнопка.textContent = "Повторить загрузку";
          } finally {
            кнопка.disabled = false;
          }
        };
      }
    };
  },
  async "/threads"() {
    const [д, п] = await Promise.all([загрузитьСвод(), api(`/api/posts?platform=threads&days=${дней}`)]);
    const th = д.подписчики.filter((x) => x.threads != null);
    const клики = д.клики || [], к = д.комментарии;
    const из = д.вступления.поИсточникам["Threads"] || 0;
    return {
      заголовок: "Threads. <span>Охваты, ответы и кто дошёл до канала.</span>",
      крошки: [["#/social", "Соцсети"]],
      html: `<div class="grid4">
              <div class="dc-metric hero" data-reveal>Подписчики<b>${int(th.at(-1)?.threads)}</b><span class="dc-muted">${th.length > 1 ? "+" + int(th.at(-1).threads - th[0].threads) + " за период" : ""}</span>${th.length > 1 ? mini(th, "threads", "Threads") : ""}</div>
              <div class="dc-metric" data-reveal>Постов<b>${int(п.length)}</b><span class="dc-muted">за ${дней} дней</span></div>
              <div class="dc-metric" data-reveal>Клики по ссылкам<b>${int(сумма(клики.map((x) => x.клики)))}</b><span class="dc-muted">из постов Threads</span>${клики.length > 1 ? mini(клики, "клики", "Клики") : ""}</div>
              <div class="dc-metric" data-reveal>Пришли в канал<b>${int(из)}</b><span class="dc-muted">по ссылкам из Threads</span></div>
            </div>` + карточка("Комментарии под чужими постами", к?.всего ? `${int(к.всего)} за ${дней} дней · ${int(к.просмотры)} просмотров` : "", комментарииThreads(к)) + карточка("Посты Threads", `клик — подробно, с ответами`, таблицаПостов(п))
    };
  },
  async "/ads"() {
    const д = await загрузитьСвод();
    const р = д.реклама;
    const дни = р?.поДням || [];
    const макс = Math.max(1, ...дни.map((x) => x.переходов));
    return {
      заголовок: "Реклама. <span>Что дал каждый креатив.</span>",
      крошки: [["#/social", "Соцсети"]],
      html: карточка("Креативы", "переходы → подписки → гайд", таблицаРекламы(д)) + (дни.length ? карточка("Переходы и подписки по дням", "светлое — переходы, тёмное — подписки", `<div class="bars">${дни.map((x) => `<div class="col" data-tip="${деньКор(x.день)}: переходов ${x.переходов}, подписались ${x.подписались}"><i style="height:${100 * x.подписались / макс}%"></i><i style="height:${100 * (x.переходов - x.подписались) / макс}%;opacity:.3"></i></div>`).join("")}</div><div class="axis"><span>${деньКор(дни[0].день)}</span><span>${деньКор(дни.at(-1).день)}</span></div>`) : "")
    };
  },
  async "/guides"() {
    const д = await загрузитьСвод();
    return {
      заголовок: "Гайды. <span>Кто открыл, дочитал и подписался.</span>",
      крошки: [["#/social", "Соцсети"]],
      html: карточка("Читатели", "все, кто открывал гайды", читателиГайдов(д)) + карточка("Дочитывание и действия", "по каждому гайду", воронки(д))
    };
  },
  async "/people"() {
    const д = await загрузитьСвод();
    const ФИЛЬТРЫ = [
      ["все", () => true],
      ["из рекламы", (x) => x.источник === "Реклама" || x.источникГайда === "blokirovka"],
      ["читали гайд", (x) => x.читалС || Object.keys(x.гайды || {}).length],
      ["в канале", (x) => x.вКанале === true],
      ["ушли", (x) => x.вКанале === false],
      ["писали в Threads", (x) => x.ответовThreads],
      ["с метками", (x) => (x.метки || []).length || x.заметки]
    ];
    let фильтр = "все";
    const показатьЛюдей = () => {
      const q = $("q").value.trim().toLowerCase().replace(/^@/, "");
      const f = ФИЛЬТРЫ.find(([н]) => н === фильтр)[1];
      const р = д.люди.filter((x) => f(x) && (!q || [x.имя, x.ник, String(x.id), ...x.метки || []].some((v) => String(v || "").toLowerCase().includes(q))));
      $("people-count").textContent = `${int(р.length)} человек`;
      $("people-table").innerHTML = таблицаЛюдей(р);
    };
    return {
      заголовок: "Люди. <span>Все, о ком что-то знаем.</span>",
      крошки: [["#/social", "Соцсети"]],
      html: `<div class="search"><input id="q" type="search" placeholder="Имя, @ник, id или метка" autocomplete="off"></div>
             <div class="seg filters" id="filters">${ФИЛЬТРЫ.map(([н]) => `<button data-f="${н}"${н === "все" ? ' class="on"' : ""}>${н}</button>`).join("")}</div>` + instagramArea(true) + карточка("Люди", '<span id="people-count"></span> · клик — карточка', `<div id="people-table"></div>`),
      после() {
        bindInstagram({ api, esc, when: датаВремя }, $("q"));
        $("q").oninput = показатьЛюдей;
        $("filters").onclick = (e) => {
          const b = e.target.closest("[data-f]");
          if (!b) return;
          фильтр = b.dataset.f;
          document.querySelectorAll("#filters button").forEach((x) => x.classList.toggle("on", x === b));
          показатьЛюдей();
        };
        показатьЛюдей();
      }
    };
  },
  async "/matches"() {
    const [м, д] = await Promise.all([api("/api/matches"), данные || загрузитьСвод()]);
    const поId = new Map((д.люди || []).filter((x) => x.id).map((x) => [x.id, x]));
    const tgИмя = (k, п = {}) => {
      const ч = поId.get(Number(k.slice(3))) || {};
      const имя = ч.имя || п.имя;
      const ник = ч.ник || п.никTg;
      return `<a href="#/person/${k.slice(3)}">${esc(имя || (ник ? "@" + ник : "id " + k.slice(3)))}</a>${ник && имя ? `<span class="sub">@${esc(ник)}</span>` : ""}`;
    };
    const thИмя = (k) => `<a href="#/who/${encodeURIComponent(k.slice(3))}">@${esc(k.slice(3))}</a><span class="sub">Threads и Инстаграм</span>`;
    const строка = (п, кнопки) => `<tr data-pair="${esc(п.tg)}|${esc(п.th)}"><td>${tgИмя(п.tg, п)}</td><td>${thИмя(п.th)}</td><td class="n">${пр(п.уверенность * 100, 100)}</td><td class="dc-muted">${п.почему.map(esc).join("<br>")}</td><td class="n">${кнопки}</td></tr>`;
    обновитьСовпадения(м.кандидаты.length);
    const шапка = '<tr><th>Telegram</th><th>Threads</th><th class="n">Уверенность</th><th>Почему</th><th></th></tr>';
    return {
      заголовок: "Совпадения. <span>Один и тот же человек в Telegram и Threads.</span>",
      крошки: [["#/people", "Люди"]],
      html: карточка("Проверь", "похоже на одного человека — подтверди или отклони", м.кандидаты.length ? `<table>${шапка}${м.кандидаты.map((п) => строка(п, '<button class="dc-btn small" data-yes>Это он</button> <button class="dc-btn ghost small" data-no>Не он</button>')).join("")}</table>` : '<div class="empty">Сомнительных пар нет.</div>') + карточка("Связаны автоматически", "уверенность высокая, пара однозначная", м.авто.length ? `<table>${шапка}${м.авто.map((п) => строка(п, '<button class="dc-btn ghost small" data-no>Не он</button>')).join("")}</table>` : '<div class="empty">Пока никого.</div>') + '<p class="dc-muted note">Пульс сам ищет совпадения раз в 30 минут: похожий ник, имя и фамилия из Telegram в нике Threads, приход в канал по ссылке Threads вскоре после ответа под постом. Одно частое имя (Дмитрий, Анна) не считается. Ник в Threads и Инстаграме один и тот же — связь с Threads относится и к Инсте. «Не он» — пара больше не предлагается.</p>',
      после() {
        $("view").onclick = async (e) => {
          const b = e.target.closest("[data-yes],[data-no]");
          if (!b) return;
          const [tg, th] = b.closest("[data-pair]").dataset.pair.split("|");
          b.disabled = true;
          await отправить("/api/match", { tg, th, yes: "yes" in b.dataset });
          показать();
        };
      }
    };
  },
  async "/inbox"() {
    const список = await api("/api/inbox?days=30");
    обновитьСчётчик(список.length);
    const строка = (x) => `<div class="inbox-item" data-ref="${esc(x.вид + ":" + x.ref)}">
            <div class="who">${x.ключ ? `<a href="${x.ключ.startsWith("tg:") ? "#/person/" + x.ключ.slice(3) : "#/who/" + encodeURIComponent(x.ключ.slice(3))}">${esc(x.имя || (x.ник ? "@" + x.ник : "без имени"))}</a>` : esc(x.имя || x.ник || "без имени")}
              <span class="dc-muted">${esc(x.где)} · ${датаВремя(x.когда)}</span>${x.вопрос ? '<span class="dc-badge">вопрос</span>' : ""}</div>
            <div class="text">${esc(x.текст)}</div>
            <div class="act">${x.ссылка ? `<a class="dc-btn ghost" href="${esc(x.ссылка)}" target="_blank" rel="noopener">Ответить ↗</a>` : ""}${x.пост ? `<a class="dc-btn ghost" href="#/post/${x.пост}">Пост</a>` : ""}<button class="dc-btn ghost" data-done="${esc(x.вид)}|${esc(x.ref)}">Отвечено</button></div></div>`;
    return {
      заголовок: "Входящие. <span>Кому ещё не ответил.</span>",
      html: instagramArea() + карточка("Telegram и Threads без ответа", `${список.length} за 30 дней · сначала вопросы`, список.length ? `<div class="inbox">${список.map(строка).join("")}</div>` : '<div class="empty">Все ответы даны.</div>') + '<p class="dc-muted note">Telegram — сообщения в группе обсуждения, на которые ты не ответил реплаем. Threads — ответы под постами, после которых ты под этим постом ничего не писал. «Отвечено» убирает из списка.</p>',
      после() {
        bindInstagram({ api, esc, when: датаВремя });
        $("view").onclick = async (e) => {
          const b = e.target.closest("[data-done]");
          if (!b) return;
          const [kind, ref] = b.dataset.done.split("|");
          b.disabled = true;
          await отправить("/api/done", { kind, ref });
          b.closest(".inbox-item").remove();
          обновитьСчётчик(document.querySelectorAll(".inbox-item").length);
        };
      }
    };
  }
};
const датаКор = (iso) => (/* @__PURE__ */ new Date(iso + "T12:00:00Z")).toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: iso.slice(0, 4) === String((/* @__PURE__ */ new Date()).getFullYear()) ? void 0 : "2-digit", timeZone: "UTC" });
разделы["/"] = async () => {
  const [разборы, планДня, личные, я, д, ф] = await Promise.all([api("/api/briefs").catch(() => null), api("/api/iphone?day=1").catch(() => null), api("/api/tasks").catch(() => null), api("/api/me").catch(() => null), загрузитьСвод().catch(() => null), api("/api/fin").then((x) => x.капитал ? x : null).catch(() => null)]);
  if (!я?.задания) return { ошибка: true, заголовок: "Пульс", html: карточка(
    "Часть данных недоступна",
    "",
    '<a class="task-all" href="#/tasks">Мой план →</a>'
  ) };
  const план = личные?.today ? личные : null;
  const события = планДня?.events;
  if (Number.isInteger(я.совпадений)) обновитьСовпадения(я.совпадений);
  const NB2 = " ";
  const цел = (n) => String(Math.round(Math.abs(n ?? 0))).replace(/\B(?=(\d{3})+(?!\d))/g, NB2);
  const ИК = {
    капитал: '<path d="M4 19.5h16"/><path d="M6.5 16v-4"/><path d="M11 16V8.5"/><path d="M15.5 16v-6"/><path d="M20 16V5"/>',
    доход: '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
    аудитория: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.8" cy="9.5" r="2.5"/><path d="M15.8 14.6c2.3.1 4 1.7 4.6 4.4"/>',
    связи: '<path d="M4.5 6.5h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H10l-3.5 3v-3h-2a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2Z"/><path d="M17.5 10h2a2 2 0 0 1 2 2v5.5"/>',
    здоровье: '<path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z"/>',
    задачи: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12.2 2.5 2.5 4.6-5"/>'
  };
  const иконка = (id) => `<span class="ic-c"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ИК[id] || ""}</svg></span>`;
  const соц = (д?.подписчики || []).map((x) => ({ ...x, все: [x.telegram, x.threads, x.instagram].every(Number.isFinite) ? x.telegram + x.threads + x.instagram : null }));
  const и = ф?.история || [];
  const здоровье = здоровьеНаГлавной(я.здоровье);
  const ХАР = я.характеристики.filter((х) => !х.скоро);
  const цельСтрока = (ц) => `<div class="goal"><div class="goal-h"><span ${["капитал", "доход"].includes(ц.метрика) ? "data-money" : ""}>${esc(ц.имя)}</span><b>${ц.прогресс != null ? `<span data-count="${Math.round(ц.прогресс * 100)}" data-format="int">${Math.round(ц.прогресс * 100)}</span>%` : "—"}</b></div><div class="xp"><i style="--w:${Math.round((ц.прогресс || 0) * 100)}%"></i></div></div>`;
  return {
    заголовок: "Дом",
    панель: { разборы, обзор: я.панель, цели: я.цели, план, планДня, здоровье: я.здоровье },
    html: '<div class="pd" id="person-panel"></div><details class="home-fold" id="day-fold"><summary>План и календарь</summary><div class="two eq" id="day-overview">' + дела.главная(план, планДня?.reminders, телефон) + карточка(
      "Календарь сегодня",
      события ? String(события.items.length) : "",
      события ? `<small class="sub">Обновлено ${телефон.когда(события.at)}</small>` + (списокДня(события.items, телефон.запись) || '<p class="dc-muted">На сегодня событий нет</p>') : '<p class="dc-muted">Нет данных календаря</p>'
    ) + '</div></details><details class="home-fold"><summary>Задания и цели</summary><div class="two eq">' + карточка("Задания на сегодня", `${я.выполнено} из ${я.задания.length}`, (я.серия ? `<div class="streak"><span>Серия постов: <b>${я.серия.дней}</b> ${я.серия.дней % 10 === 1 && я.серия.дней % 100 !== 11 ? "день" : [2, 3, 4].includes(я.серия.дней % 10) && ![12, 13, 14].includes(я.серия.дней % 100) ? "дня" : "дней"} подряд</span><div class="dots">${я.серия.неделя.map((x) => `<i class="${x.есть ? "on" : ""}" title="${x.б}"></i>`).join("")}</div></div>` : "") + `<div class="quests">${я.задания.map((t) => `<a class="quest ${t.готово ? "done" : ""}" href="${t.куда}"><i>${t.готово ? "✓" : ""}</i><span>${esc(t.имя)}</span><span class="go">→</span></a>`).join("")}</div>`) + карточка("Цели", '<button class="link" id="edit-goals">изменить</button>', `<div id="goals">${я.цели.map(цельСтрока).join("")}</div>
          <form id="goals-form" class="goals-form" hidden>${я.цели.map((ц) => `<div class="g-row"><input name="имя" value="${esc(ц.имя)}" placeholder="Название"><select name="метрика" class="fin-select">${ХАР.map((х) => `<option value="${х.id}" ${х.id === ц.метрика ? "selected" : ""}>${esc(х.имя)}</option>`).join("")}</select><input name="цель" value="${ц.цель}" inputmode="decimal" placeholder="Цифра"><button type="button" class="link" data-del-goal>убрать</button></div>`).join("")}
          <div class="g-act"><button type="button" class="dc-btn ghost small" id="add-goal">+ цель</button><button class="dc-btn small" type="submit">Сохранить</button></div></form>`) + `</div></details><details class="home-fold"><summary>Разделы и быстрые ссылки</summary><div class="areas-home">
          <a class="area-tile" href="#/social" data-reveal><div class="t-h">${иконка("аудитория")}<span>Соцсети</span></div><b>${int(соц.at(-1)?.все)}</b><span>подписок на трёх площадках</span>${соц.filter((x) => x.все != null).length > 1 ? mini(соц, "все", "Подписки") : ""}<em>Аудитория, посты, гайды →</em></a>
          <a class="area-tile" href="#/fin" data-reveal><div class="t-h">${иконка("капитал")}<span>Капитал</span></div><b data-money>${ф ? (ф.капитал.всего < 0 ? "−" : "") + цел(ф.капитал.всего) + NB2 + "₽" : "—"}</b><span>счета, доходность, расходы</span>${и.length > 1 ? mini(и.slice(-180), "в", "Капитал, ₽", { money: true }) : ""}<em>Открыть →</em></a>
          <a class="area-tile" href="#/health" data-reveal><div class="t-h">${иконка("здоровье")}<span>Здоровье</span></div><b>${esc(здоровье.значение)}</b><span>${esc(здоровье.подпись)}</span><em>Открыть →</em></a>
          <a class="area-tile" href="#/tasks" data-reveal><div class="t-h">${иконка("задачи")}<span>Задачи</span></div><b>${int(план ? план.today.length + план.late.length : null)}</b><span>на сегодня</span><em>Мой план →</em></a>
        </div><div class="quick"><a class="dc-btn ghost" href="#/inbox">Входящие</a><a class="dc-btn ghost" href="#/fin/ops">Операции</a><a class="dc-btn ghost" href="#/people">Люди</a></div></details>`,
    после() {
      дела.подключить(план);
      const tasks = план?.done.filter((x) => Number.isFinite(x.completed)).map((x) => new Date(x.completed + 108e5).toISOString().slice(0, 10));
      if (я.панель) overview($("person-panel"), { ...я.панель, goals: я.цели, tasks, plan: план, briefs: разборы, planDay: планДня, phone: планДня?.reminders?.items, events: события, finance: ф, health: я.здоровье }, hideSums, (usd) => {
        const tile = document.querySelector('.area-tile[href="#/fin"]');
        const { stats, dates, rates } = я.панель;
        $("goals")?.querySelectorAll(".goal").forEach((row, i) => {
          const goal = я.цели[i], rate2 = rates?.at(-1);
          row.querySelector(".goal-usd")?.remove();
          if (rate2 > 0 && ["капитал", "доход"].includes(goal?.метрика)) {
            const note = document.createElement("small");
            note.className = "goal-usd dc-muted";
            const pair = usd ? [[goal.цель / rate2, "$"], [goal.цель, "₽"]] : [[goal.цель, "₽"], [goal.цель / rate2, "$"]];
            pair.forEach(([v, u], i2) => {
              const amount = document.createElement(i2 ? "small" : "span");
              amount.setAttribute("data-money", "");
              amount.textContent = Math.round(v).toLocaleString("ru-RU") + " " + u + (goal.метрика === "доход" ? "/мес" : "");
              note.append(amount);
            });
            row.append(note);
          }
        });
        if (document.documentElement.classList.contains("hide-sums")) hideSums(true, $("goals"));
        const series = stats.find((s) => s.id === "капитал")?.values;
        if (!tile || !series?.length) return;
        const rows = dates.map((день, i) => ({ день, в: !usd ? series[i] : rates?.[i] > 0 && series[i] != null ? series[i] / rates[i] : null })).slice(-180);
        const unit = usd ? "$" : "₽";
        const rub = series.at(-1), rate = rates?.at(-1);
        const alt = usd ? rub : rate > 0 && rub != null ? rub / rate : null;
        tile.querySelector(".tile-alt")?.remove();
        tile.querySelector("b").outerHTML = "<b data-money>" + (rows.at(-1).в?.toLocaleString("ru-RU", { maximumFractionDigits: usd ? 2 : 0 }) ?? "—") + " " + unit + '</b><small class="tile-alt dc-muted" data-money>' + (alt?.toLocaleString("ru-RU", { maximumFractionDigits: usd ? 0 : 2 }) ?? "—") + " " + (usd ? "₽" : "$") + "</small>";
        const chart = tile.querySelector("pulse-line");
        if (chart) chart.outerHTML = mini(rows, "в", "Капитал, " + unit, { money: true });
        if (document.documentElement.classList.contains("hide-sums")) hideSums(true, tile);
      });
      requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll("#view .xp i, #view .glow-bar i").forEach((el) => el.classList.add("go"))));
      const форма = $("goals-form");
      $("edit-goals").onclick = () => {
        форма.hidden = !форма.hidden;
        $("goals").hidden = !форма.hidden;
      };
      const строка = () => `<div class="g-row"><input name="имя" placeholder="Название"><select name="метрика" class="fin-select">${ХАР.map((х) => `<option value="${х.id}">${esc(х.имя)}</option>`).join("")}</select><input name="цель" inputmode="decimal" placeholder="Цифра"><button type="button" class="link" data-del-goal>убрать</button></div>`;
      $("add-goal").onclick = () => форма.querySelector(".g-act").insertAdjacentHTML("beforebegin", строка());
      форма.onclick = (e) => {
        const b = e.target.closest("[data-del-goal]");
        if (b) b.closest(".g-row").remove();
      };
      форма.onsubmit = async (e) => {
        e.preventDefault();
        const цели = [...форма.querySelectorAll(".g-row")].map((r2) => ({ имя: r2.querySelector("[name=имя]").value, метрика: r2.querySelector("[name=метрика]").value, цель: r2.querySelector("[name=цель]").value })).filter((ц) => ц.цель);
        const r = await отправить("/api/goals", { цели });
        if (r.ошибка) alert(r.ошибка);
        else показать();
      };
    }
  };
};
const жизнь = страницыЖизни({ $, esc, карточка, api });
Object.assign(разделы, жизнь.страницы);
const фин = страницыФинансов({ $, esc, карточка, api, отправить, показать: () => показать(), датаКор });
Object.assign(разделы, фин.страницы);
function читателиГайдов(д) {
  const ч = д.гайды.читатели;
  if (!ч || !ч.всего) return '<div class="empty">Выгрузки из бота гайдов ещё нет.</div>';
  const ист = Object.entries(ч.поИсточникам).sort((a, b) => b[1] - a[1]);
  const макс = Math.max(1, ...ч.поДням.map((x) => x.читателей));
  return `<div class="guide"><div>
      <table><tr><th>Откуда</th><th class="n">Читателей</th><th class="n">Подписались на канал</th></tr>${ист.map(([k, n]) => `<tr><td>${esc(имяИсточникаГайда(k))}</td><td class="n">${int(n)}</td><td class="n">${int(ч.подписалисьПоИсточникам[k] || 0)} <span class="dc-muted">${пр(ч.подписалисьПоИсточникам[k] || 0, n)}</span></td></tr>`).join("")}
      <tr><td class="dc-muted">хотят следующий гайд</td><td class="n">${int(ч.хотятСледующий)}</td><td></td></tr></table></div>
      <div><div class="dc-muted" style="font-size:12px;margin-bottom:6px">Открыли гайд впервые, по дням</div>
      <div class="depth">${ч.поДням.map((x) => `<i title="${деньКор(x.день)}: ${x.читателей}" style="height:${100 * x.читателей / макс}%"></i>`).join("")}</div>
      <div class="depth-cap"><span>${ч.поДням[0] ? деньКор(ч.поДням[0].день) : ""}</span><span>${ч.поДням.at(-1) ? деньКор(ч.поДням.at(-1).день) : ""}</span></div></div></div>`;
}
function воронки(д) {
  const г = д.гайды.гайды;
  if (!г.length) return '<div class="empty">Подробный замер (до какого раздела дочитали, сколько читали, кто поделился) появится с новыми читателями.</div>';
  return г.map((x) => {
    const шаги = [["Открыли", x.людей], ["Дочитали", x.дочитали], ["Забрали файл", x.файл], ["Перешли в канал", x.вКанал], ["Хотят следующий", x.подписка], ["Поделились", x.поделились]];
    const макс = x.людей || 1;
    const ист = Object.entries(x.источники).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${имяИсточникаГайда(k)} ${n}`).join(" · ");
    return `<div class="guide"><div><h4>${esc(ИМЕНА_ГАЙДОВ[x.гайд] || x.гайд)}</h4>
          <div class="funnel">${шаги.map(([т, n]) => `<div>${т}<i style="width:${100 * n / макс}%"></i><b>${int(n)}</b></div>`).join("")}</div>
          <p class="dc-muted note">${x.медианаСекунд ? "Медиана времени · " + int(x.медианаСекунд) + " сек" : "Пока нет замеров времени"} · открытий ${int(x.открытий)}<br>Откуда: ${esc(ист || "—")}</p></div>
          <div><div class="dc-muted" style="font-size:12px;margin-bottom:6px">${x.разделов ? "До какого раздела дошли (из " + x.разделов + ")" : "Пока нет данных о глубине"}</div>
          <div class="depth">${x.дошли.map((n, i) => `<i title="раздел ${i + 1}: ${n}" style="height:${100 * n / (x.дошли[0] || 1)}%"></i>`).join("")}</div>
          <div class="depth-cap"><span>начало</span><span>конец</span></div></div></div>`;
  }).join("");
}
async function страницаПоста(id) {
  const п = await api(`/api/post/${id}`);
  if (п.ошибка) return { заголовок: "Пост не найден", html: `<div class="empty">${esc(п.ошибка)}</div>` };
  const з = п.замеры;
  const посл = з.at(-1) || {};
  const о = п.оценка;
  const раздел = п.площадка === "telegram" ? ["#/telegram", "Telegram"] : ["#/threads", "Threads"];
  const макс = Math.max(1, ...з.map((x) => x.просмотры || 0));
  const подписки = Object.entries(п.подпискиЗаСутки.поИсточникам).map(([k, n]) => `${esc(k)} ${n}`).join(" · ");
  const комм = п.комментарии.filter((к) => !к.свой);
  return {
    после() {
      const jump = document.querySelector("[data-discussion]");
      if (jump) jump.onclick = (e) => {
        e.preventDefault();
        document.querySelector("#view .comments")?.closest(".dc-card")?.scrollIntoView({ block: "start" });
      };
    },
    заголовок: `${esc((п.текст || "Пост").split("\n")[0].slice(0, 70))}`,
    крошки: [["#/social", "Соцсети"], раздел],
    html: `<section class="pd px-page social-block social-post">
            <div class="pd-top"><small>${ПЛОЩАДКА[п.площадка]} · ${датаВремя(п.когда)}</small>
            ${о.итог || о.сейчас ? оценка(о.итог || о.сейчас, о.кМедиане ?? о.сейчасКМедиане) : ""}</div>
            <div class="px-num">${int(посл.просмотры)} <small>просмотров${п.база ? " · обычно " + int(п.база.median_views) : ""}</small></div>
            ${з.length > 1 ? mini(з, "просмотры", "Просмотры") : ""}
            <div class="social-figures"><span><small>Реакции</small><b>${int(посл.реакции)}</b></span><span><small>Ответы</small><b>${int(посл.ответы ?? (п.площадка === "telegram" ? комм.length : null))}</b></span><span><small>Репосты</small><b>${int(посл.репосты)}</b></span></div>
            ${о.итог ? "<small>Итог через 72 ч</small>" : о.уверенность ? "<small>Предварительно · " + esc(о.уверенность) + "</small>" : ""}
            ${п.подпискиЗаСутки.всего != null ? `<details><summary>Подписки канала за сутки · ${int(п.подпискиЗаСутки.всего)}</summary><small>Все подписки за 24 часа после публикации. Связь с постом не установлена.</small><p>${подписки}</p></details>` : ""}
        </section>` + (комм.length ? `<a class="social-jump" href="#/post/${п.id}" data-discussion>К обсуждению · ${комм.length} ↓</a>` : "") + '<div class="two">' + карточка("Текст", ПЛОЩАДКА[п.площадка], `<div class="post-text">${esc(п.текст)}</div>${п.рубрика ? `<p class="dc-muted note">Рубрика: ${esc(п.рубрика)}${п.формат ? " · " + esc(п.формат) : ""}</p>` : ""}`) + карточка("Как набирал просмотры", "замеры после выхода", з.length ? `${з.length > 1 ? `<div class="depth" style="height:140px">${з.map((x) => `<i title="${esc(x.когда)}: ${int(x.просмотры)}" style="height:${100 * (x.просмотры || 0) / макс}%"></i>`).join("")}</div><div class="depth-cap">${з.map((x) => `<span>${esc(x.когда)}</span>`).join("")}</div>` : ""}
          <table style="margin-top:12px"><tr><th>Через</th><th class="n">Просмотры</th><th class="n">Реакции</th><th class="n">Ответы</th><th class="n">Репосты</th></tr>${з.map((x) => `<tr><td>${esc(x.когда)}</td><td class="n">${int(x.просмотры)}</td><td class="n">${int(x.реакции)}</td><td class="n">${int(x.ответы)}</td><td class="n">${int(x.репосты)}</td></tr>`).join("")}</table>` : '<div class="empty">Замеров нет.</div>') + "</div>" + карточка("Комментарии", `В журнале · ${комм.length} без твоих ответов`, п.комментарии.length ? `<div class="comments">${п.комментарии.map((к) => `
          <div class="comment${к.свой ? " own" : ""}"><div class="who">${к.свой ? "ты" : к.id > 0 ? `<a href="#/person/${к.id}">${esc(к.имя || (к.ник ? "@" + к.ник : "Автор"))}</a>` : п.площадка === "threads" && accountLink({ площадка: "threads", ник: к.ник }) ? `<a href="${accountLink({ площадка: "threads", ник: к.ник })}">@${esc(к.ник)}</a>` : esc(к.ник ? "@" + к.ник : "без имени")}<span>${датаВремя(к.когда)}</span></div><div>${esc(к.текст)}</div></div>`).join("")}</div>` : `<div class="empty">Нет записанных комментариев.</div>`)
  };
}
async function страницаЧеловека(id, ник = null, threadsOnly = false) {
  const ч = await api(ник ? `/api/who/${encodeURIComponent(ник)}${threadsOnly ? "?platform=threads" : ""}` : `/api/person/${id}`);
  const имя = ч.имя || (ч.ник ? "@" + ч.ник : "id " + ч.id);
  const гайды = Object.entries(ч.гайды || {});
  const нТh = ч.никThreads || (ч.комментарии.some((к) => к.площадка === "threads") ? ч.ник : null);
  if (ч.перейти && !id) {
    location.hash = "#/person/" + ч.перейти;
    return { заголовок: "…", html: "" };
  }
  const подпись = ч.имя && ч.ник ? "@" + esc(ч.ник) : "";
  return {
    заголовок: `${esc(имя)} <span>${подпись}</span>`,
    крошки: [["#/social", "Соцсети"], ["#/people", "Люди"]],
    html: `<section class="pd px-page social-person">
            <div class="social-figures">
            <span><small>События</small><b>${int(ч.события.length)}</b></span>
            <span><small>Сообщения</small><b>${int(ч.сообщения.length + ч.комментарии.length)}</b></span>
            <span><small>Гайды</small><b>${int(гайды.length)}</b></span></div>
            <small>${ч.события.length ? "С " + дата(ч.события[0].когда) + " · " : ""}${esc(ч.реклама ? "Реклама · " + [ч.реклама.ссылка, ч.реклама.креатив].filter(Boolean).join(" · ") : ч.события.find((e) => /подписался|открыл/.test(e.вид))?.где || (ч.id ? "Telegram" : "Threads"))}</small>
            ${гайды.length ? "<small>" + гайды.map(([g, v]) => esc(краткоГайд(g)) + " · до раздела " + int(v.глубина)).join(" · ") + "</small>" : ""}
        </section>` + discussionCard(ч) + '<details class="social-tools"><summary>Заметки, метки и связи</summary>' + карточка("Заметки и метки", "видишь только ты", `
          <div class="chips" id="tags">${(ч.метки || []).map((m) => `<span class="dc-badge tag">${esc(m)} <button data-untag="${esc(m)}" title="убрать">×</button></span>`).join("")}
            ${МЕТКИ.filter((m) => !(ч.метки || []).includes(m)).map((m) => `<button class="dc-btn ghost small" data-tag="${esc(m)}">+ ${esc(m)}</button>`).join("")}</div>
          <form class="note-form" id="note-form"><textarea id="note-text" rows="2" placeholder="Заметка: о чём говорили, что хочет, когда написать"></textarea><button class="dc-btn" type="submit">Сохранить</button></form>
          <div class="notes">${(ч.заметки || []).map((n) => `<div class="comment"><div class="who">заметка<span>${датаВремя(n.at)} <button class="link" data-delnote="${n.id}">удалить</button></span></div><div>${esc(n.text)}</div></div>`).join("")}</div>
          <form class="note-form" id="link-form"><input id="link-to" placeholder="${ч.id ? "Ник в Threads этого человека" : "Его @ник или id в Telegram"}" autocomplete="off"><button class="dc-btn ghost" type="submit">Это он же</button></form>
          ${(ч.связиПодробно || []).map((с) => `<p class="dc-muted note">Связан${с.авто ? ` автоматически (${пр(с.уверенность * 100, 100)})` : ""}: <a href="${с.ключ.startsWith("tg:") ? "#/person/" + с.ключ.slice(3) : "#/who/" + encodeURIComponent(с.ключ.slice(3))}">${с.ключ.startsWith("tg:") ? "Telegram " + с.ключ.slice(3) : "Threads @" + esc(с.ключ.slice(3))}</a> <button class="link" data-unlink="${esc(с.ключ)}">${с.авто ? "не он" : "развязать"}</button>${с.почему.length ? `<span class="sub">${с.почему.map(esc).join("; ")}</span>` : ""}</p>`).join("")}`) + "</details>" + ((ч.интересы || []).length ? карточка("Интересы", "по темам постов, под которыми писал, и прочитанным гайдам", `<div class="chips">${ч.интересы.map((и) => `<span class="dc-badge">${esc(и.тема)} · ${и.раз}</span>`).join("")}</div>`) : "") + '<details class="social-tools social-history"><summary>История · ' + ч.события.length + "</summary>" + карточка("История", "от новых событий к старым", ч.события.length ? `<div class="timeline">${ч.события.slice().reverse().map((e) => `<div><span class="when">${датаВремя(e.когда)}</span><b>${esc(e.вид)}</b>${e.где ? `<span class="dc-muted">${e.пост ? `<a href="#/post/${e.пост}">${esc(e.где)}</a>` : esc(e.где)}</span>` : ""}</div>`).join("")}</div>` : '<div class="empty">Пока ничего.</div>') + '</details><div class="two">' + (ч.комментарии.length ? карточка("Ответы под постами", `${ч.комментарии.length}`, `<div class="comments">${ч.комментарии.slice().reverse().map((к) => `<div class="comment"><div class="who">${к.поНику ? "Совпал ник · " : ""}${к.пост ? `<a href="#/post/${к.пост}">${к.площадка === "tg" ? "Telegram" : "Threads"} · к посту</a>` : ""}<span>${датаВремя(к.когда)}</span></div><div>${esc(к.текст)}</div></div>`).join("")}</div>`) : "") + карточка("Переписка в группе", "сообщения и комментарии в Telegram", ч.сообщения.length ? `<div class="comments">${ч.сообщения.slice().reverse().map((g) => `<div class="comment"><div class="who">${g.пост ? `<a href="#/post/${g.пост}">К посту ›</a>` : "в группе"}<span>${датаВремя(g.когда)}</span></div><div>${esc(g.текст)}</div></div>`).join("")}</div>` : '<div class="empty">Пока не писал.</div>') + карточка("Аккаунты", "связь между сетями", `<table><tr><td>Telegram</td><td>${ч.id ? ч.ник ? "@" + esc(ч.ник) : "id " + ч.id : '<span class="dc-muted">не найден</span>'}</td></tr>
          <tr><td>Threads</td><td class="dc-muted">${нТh ? `@${esc(нТh)}${ч.никThreads ? " (связан)" : ч.id ? " (совпал ник)" : ""}` : "не найден"}</td></tr>
          <tr><td>Инстаграм</td><td class="dc-muted">${нТh ? `@${esc(нТh)} (тот же ник, что в Threads)` : "не найден"}</td></tr></table>
          <p class="dc-muted note">Сети связываются автоматически (раздел «Совпадения») или вручную кнопкой «Это он же». Совпадение ников само по себе не подтверждает связь.</p>`) + "</div>",
    после() {
      const ключ = ч.ключ;
      const обновить = () => показать();
      $("view").onclick = async (e) => {
        const t = e.target.closest("[data-tag],[data-untag],[data-delnote],[data-unlink]");
        if (!t) return;
        e.preventDefault();
        if (t.dataset.tag) await отправить("/api/tag", { key: ключ, tag: t.dataset.tag });
        if (t.dataset.untag) await отправить("/api/tag", { key: ключ, tag: t.dataset.untag, on: false });
        if (t.dataset.delnote) await отправить("/api/note/delete", { id: t.dataset.delnote });
        if (t.dataset.unlink) await отправить("/api/link", { a: ключ, b: t.dataset.unlink, on: false });
        обновить();
      };
      $("note-form").onsubmit = async (e) => {
        e.preventDefault();
        const text = $("note-text").value.trim();
        if (!text) return;
        await отправить("/api/note", { key: ключ, text });
        обновить();
      };
      $("link-form").onsubmit = async (e) => {
        e.preventDefault();
        const v = $("link-to").value.trim().replace(/^@/, "").toLowerCase();
        if (!v) return;
        let b = null;
        if (ч.id) b = "th:" + v;
        else if (/^\d+$/.test(v)) b = "tg:" + v;
        else {
          const д = данные || await загрузитьСвод();
          const н = д.люди.find((x) => x.id && String(x.ник || "").toLowerCase() === v);
          if (!н) {
            alert("Не нашёл такого ника среди людей в Telegram. Введи его id.");
            return;
          }
          b = "tg:" + н.id;
        }
        const r = await отправить("/api/link", { a: ключ, b });
        if (r.ошибка) alert(r.ошибка);
        else обновить();
      };
    }
  };
}
const счётчики = { inbox: 0, match: 0 };
const нарисоватьСчётчики = () => document.querySelectorAll("[data-counter]").forEach((el) => {
  const n = счётчики[el.dataset.counter];
  el.textContent = n ? String(n) : "";
});
function обновитьСчётчик(n) {
  счётчики.inbox = n;
  нарисоватьСчётчики();
}
function обновитьСовпадения(n) {
  счётчики.match = n;
  нарисоватьСчётчики();
}
const ИКОНКИ = {
  home: '<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M13.1061 22H10.8939C7.44737 22 5.72409 22 4.54903 20.9882C3.37396 19.9764 3.13025 18.2827 2.64284 14.8952L2.36407 12.9579C1.98463 10.3208 1.79491 9.00229 2.33537 7.87495C2.87583 6.7476 4.02619 6.06234 6.32691 4.69181L7.71175 3.86687C9.80104 2.62229 10.8457 2 12 2C13.1543 2 14.199 2.62229 16.2882 3.86687L17.6731 4.69181C19.9738 6.06234 21.1242 6.7476 21.6646 7.87495C22.2051 9.00229 22.0154 10.3208 21.6359 12.9579L21.3572 14.8952C20.8697 18.2827 20.626 19.9764 19.451 20.9882C18.2759 22 16.5526 22 13.1061 22Z" opacity=".5"/><path fill="currentColor" d="M8.25 18C8.25 17.5858 8.58579 17.25 9 17.25H15C15.4142 17.25 15.75 17.5858 15.75 18C15.75 18.4142 15.4142 18.75 15 18.75H9C8.58579 18.75 8.25 18.4142 8.25 18Z"/></svg>',
  money: '<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="M20.9883 8C21.0585 7.99997 21.1263 8.00009 21.1885 8.00391C22.1109 8.0605 22.9263 8.76127 22.9951 9.74023C22.9996 9.80444 23 9.87433 23 9.93848V14.0615C23 14.1257 22.9996 14.1956 22.9951 14.2598C22.9263 15.2387 22.1109 15.9395 21.1885 15.9961C21.1263 15.9999 21.0585 16 20.9883 16H18.2148C15.9435 16 14 14.2639 14 12C14 9.73609 15.9435 8.00004 18.2148 8H20.9883ZM17.9707 10.9336C17.3859 10.9336 16.9121 11.4109 16.9121 12C16.9121 12.5891 17.3859 13.0664 17.9707 13.0664C18.5554 13.0663 19.0293 12.5891 19.0293 12C19.0293 11.4109 18.5554 10.9337 17.9707 10.9336Z" clip-rule="evenodd"/><path fill="currentColor" d="M9.75 7C10.1642 7 10.5 7.33579 10.5 7.75C10.5 8.16421 10.1642 8.5 9.75 8.5H5.75C5.33579 8.5 5 8.16421 5 7.75C5 7.33579 5.33579 7 5.75 7H9.75Z"/><path fill="currentColor" d="M21.1394 8.00152C21.1394 6.82091 21.0965 5.55447 20.3418 4.64658C20.2689 4.55894 20.1914 4.47384 20.1088 4.39124C19.3604 3.64288 18.4114 3.31076 17.239 3.15314C16.0998 2.99997 14.6442 2.99999 12.8064 3H10.6936C8.85583 2.99999 7.40019 2.99997 6.26098 3.15314C5.08856 3.31076 4.13961 3.64288 3.39124 4.39124C2.64288 5.13961 2.31076 6.08856 2.15314 7.26098C1.99997 8.40019 1.99999 9.85581 2 11.6936V11.8064C1.99999 13.6442 1.99997 15.0998 2.15314 16.239C2.31076 17.4114 2.64288 18.3604 3.39124 19.1088C4.13961 19.8571 5.08856 20.1892 6.26098 20.3469C7.40018 20.5 8.8558 20.5 10.6935 20.5H12.8064C14.6442 20.5 16.0998 20.5 17.239 20.3469C18.4114 20.1892 19.3604 19.8571 20.1088 19.1088C20.3133 18.9042 20.487 18.6844 20.6346 18.4486C21.0851 17.7291 21.1394 16.8473 21.1394 15.9985C21.0912 16 21.0404 16 20.9882 16L18.2149 16C15.9435 16 14 14.2639 14 12C14 9.73607 15.9435 8.00001 18.2149 8.00001L20.9881 8.00001C21.0403 7.99999 21.0912 7.99997 21.1394 8.00152Z" opacity=".5"/></svg>',
  social: '<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M12 13C15.3137 13 18 14.567 18 16.5C18 18.433 15.3137 20 12 20C8.68629 20 6 18.433 6 16.5C6 14.567 8.68629 13 12 13Z"/><path fill="currentColor" d="M12 4C13.933 4 15.5 5.567 15.5 7.5C15.5 9.433 13.933 11 12 11C10.067 11 8.5 9.433 8.5 7.5C8.5 5.567 10.067 4 12 4Z"/><g fill="currentColor" opacity=".5"><path d="M6 14C8.20914 14 10 15.1193 10 16.5C10 17.8807 8.20914 19 6 19C3.79086 19 2 17.8807 2 16.5C2 15.1193 3.79086 14 6 14Z"/><path d="M18 14C20.2091 14 22 15.1193 22 16.5C22 17.8807 20.2091 19 18 19C15.7909 19 14 17.8807 14 16.5C14 15.1193 15.7909 14 18 14Z"/><path d="M7 5C8.38071 5 9.5 6.11929 9.5 7.5C9.5 8.88071 8.38071 10 7 10C5.61929 10 4.5 8.88071 4.5 7.5C4.5 6.11929 5.61929 5 7 5Z"/><path d="M17 5C18.3807 5 19.5 6.11929 19.5 7.5C19.5 8.88071 18.3807 10 17 10C15.6193 10 14.5 8.88071 14.5 7.5C14.5 6.11929 15.6193 5 17 5Z"/></g></svg>',
  health: '<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="M2 9.26044C2 13.0079 6.01943 16.9714 8.96173 19.3707C10.2937 20.4569 10.9597 21 12 21C13.0403 21 13.7063 20.4569 15.0383 19.3707C17.9806 16.9714 22 13.008 22 9.2604C22 3.34931 16.4998 0.662637 12 5.49877C7.50016 0.662637 2 3.3495 2 9.26044Z" opacity=".5"/><path fill="currentColor" d="M10.0932 10.7463C10.1827 10.6184 10.2571 10.5123 10.3233 10.4214C10.3793 10.5189 10.4418 10.6324 10.517 10.7692L12.2273 13.8788C12.3933 14.1809 12.5562 14.4772 12.7197 14.6921C12.8947 14.9222 13.2023 15.2374 13.6954 15.2467C14.1884 15.256 14.5077 14.9525 14.6912 14.7292C14.8627 14.5205 15.0365 14.2306 15.2138 13.9349L15.2692 13.8426C15.49 13.4746 15.629 13.2445 15.752 13.0783C15.8654 12.9252 15.9309 12.8752 15.9798 12.8475C16.0286 12.8198 16.1052 12.7894 16.2948 12.771C16.5006 12.751 16.7694 12.7502 17.1986 12.7502H18C18.4142 12.7502 18.75 12.4144 18.75 12.0002C18.75 11.586 18.4142 11.2502 18 11.2502L17.1662 11.2502C16.7791 11.2501 16.4367 11.2501 16.1497 11.278C15.8385 11.3083 15.5357 11.3752 15.2407 11.5422C14.9457 11.7093 14.7325 11.9345 14.5465 12.1857C14.3749 12.4175 14.1988 12.711 13.9996 13.043L13.9996 13.0431L13.9521 13.1223C13.8654 13.2668 13.793 13.3873 13.7284 13.4906C13.6676 13.3849 13.5999 13.2619 13.5186 13.1142L11.8092 10.006C11.6551 9.72566 11.5015 9.44632 11.3458 9.24153C11.1756 9.01781 10.8839 8.722 10.4164 8.69676C9.94887 8.67152 9.62698 8.93419 9.43373 9.13829C9.25683 9.32512 9.0741 9.5863 8.89069 9.84847L8.58131 10.2905C8.35416 10.615 8.21175 10.8171 8.08848 10.963C7.975 11.0972 7.91193 11.1412 7.86538 11.1654C7.81882 11.1896 7.74663 11.2161 7.57159 11.2321C7.38144 11.2495 7.13413 11.2502 6.73803 11.2502H6C5.58579 11.2502 5.25 11.586 5.25 12.0002C5.25 12.4144 5.58579 12.7502 6 12.7502L6.76812 12.7502H6.76813C7.12509 12.7502 7.44153 12.7502 7.70801 12.7259C7.99707 12.6995 8.27904 12.6412 8.55809 12.4959C8.83714 12.3506 9.04661 12.153 9.234 11.9314C9.40676 11.727 9.58821 11.4678 9.79291 11.1753L10.0932 10.7463Z"/></svg>',
  tasks: '<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="6" fill="currentColor" opacity=".5"/><path d="m7.8 12.3 2.9 2.9 5.6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
Object.assign(разделы, страницыОбзора({ api, esc, карточка, датаВремя, загрузитьСвод, int }));
const ОБЛАСТИ = {
  tasks: { имя: "Задачи", меню: [["#/tasks", "Мой план"]] },
  social: { имя: "Соцсети", меню: [["#/inbox", "Входящие", "inbox"], ["#/social", "Обзор"], ["#/telegram", "Telegram"], ["#/threads", "Threads"], ["#/instagram", "Инстаграм"], ["#/ads", "Реклама"], ["#/guides", "Гайды"], ["#/people", "Люди"], ["#/matches", "Совпадения", "match"]] },
  money: { имя: "Капитал", меню: [["#/fin", "Обзор"], ["#/fin/returns", "Доходность"], ["#/fin/accounts", "Счета"], ["#/fin/flow", "Доходы и расходы"], ["#/fin/budget", "Бюджет и планы"], ["#/fin/debts", "Кредиты и долги"], ["#/fin/ops", "Операции"]] },
  health: { имя: "Здоровье", меню: [["#/health", "Обзор"]] }
};
const областьПути = (п) => п === "/" ? null : п === "/tasks" ? "tasks" : /^\/fin/.test(п) ? "money" : /^\/health/.test(п) ? "health" : "social";
const пункт = ([h, t, счёт]) => !h ? `<a class="soon">${esc(t)} <span>скоро</span></a>` : /^https?:/.test(h) ? `<a href="${h}" target="_blank" rel="noopener" class="ext">${esc(t)}</a>` : `<a href="${h}">${esc(t)}${счёт ? ` <span class="count" data-counter="${счёт}"></span>` : ""}</a>`;
function нарисоватьМеню(область) {
  document.querySelectorAll("#areas a").forEach((a) => a.classList.toggle("on", a.dataset.area === область));
  $("area-nav").innerHTML = область ? `<div class="group">${esc(ОБЛАСТИ[область].имя)}</div>` + ОБЛАСТИ[область].меню.map(пункт).join("") : "";
  $("tabbar").innerHTML = '<div class="glass-bar">' + [["#/", "Дом", null, "home"], ["#/fin", "Капитал", "money", "money"], ["#/social", "Соцсети", "social", "social"], ["#/health", "Здоровье", "health", "health"], ["#/tasks", "Задачи", "tasks", "tasks"]].map(([h, t, о, и]) => `<a href="${h}" class="${о === область ? "on" : ""}"${о === область ? ' aria-current="page"' : ""}><span class="ic">${ИКОНКИ[и]}${о === "social" ? '<span class="badge" data-counter="inbox"></span>' : ""}</span><span class="lb">${esc(t)}</span></a>`).join("") + "</div>";
  нарисоватьСчётчики();
}
function подписатьТаблицы() {
  for (const t of document.querySelectorAll("#view table")) {
    const шапка = [...t.querySelector("tr")?.querySelectorAll("th") || []].map((th) => th.textContent.trim());
    if (t.classList.contains("cards") || t.classList.contains("plain")) continue;
    if (!шапка.length) {
      t.classList.add("plain");
      continue;
    }
    t.classList.add("cards");
    for (const tr of t.querySelectorAll("tr")) [...tr.children].forEach((td, i) => {
      if (td.tagName === "TD" && шапка[i]) td.dataset.label = шапка[i];
    });
  }
}
new MutationObserver(() => подписатьТаблицы()).observe(document.getElementById("view"), { childList: true, subtree: true });
const меню = (открыть) => {
  document.body.classList.toggle("menu-open", открыть);
};
const кешСтраниц = /* @__PURE__ */ new Map();
let номерПоказа = 0, текущийКлюч = null, поСсылке = false;
document.addEventListener("click", (e) => {
  if (e.target.closest('a[href^="#"], [data-href]')) поСсылке = true;
}, true);
const тихоДвигаться = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
async function построить(путь, чистый) {
  let m;
  try {
    if (m = путь.match(/^\/post\/(\d+)/)) return await страницаПоста(m[1]);
    if (m = путь.match(/^\/person\/(\d+)/)) return await страницаЧеловека(m[1]);
    if (m = путь.match(/^\/who\/([^/]+)/)) return await страницаЧеловека(null, decodeURIComponent(m[1]), путь.endsWith("/threads"));
    if (m = чистый.match(/^\/fin\/account\/([\w-]+)/)) return await фин.страницаСчёта(m[1]);
    if (m = чистый.match(/^\/health\/day\/(\d{4}-\d{2}-\d{2})/)) return await жизнь.страницаДня(m[1]);
    return await (разделы[чистый] || разделы["/"])();
  } catch (err) {
    return { заголовок: "Ошибка", html: `<div class="empty">${esc(err.message)}</div>`, ошибка: true };
  }
}
function оформить(путь, чистый) {
  const раздел = /^\/fin/.test(чистый) ? "#" + чистый.replace(/^\/fin\/account\/.*/, "/fin/accounts") : "#" + (путь.match(/^\/[a-z]*/)?.[0] || "/");
  const подсветка = /^\/post/.test(путь) ? null : /^\/(person|who)/.test(путь) ? "#/people" : раздел;
  нарисоватьМеню(областьПути(чистый));
  document.querySelectorAll("#area-nav a[href]").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === подсветка));
  меню(false);
  document.body.classList.toggle("no-period", чистый === "/" || /^\/(tasks|post|person|who|inbox|matches|fin|health)/.test(путь));
  document.body.classList.toggle("in-fin", /^\/fin/.test(путь));
}
function нарисовать(стр, { оживить }) {
  document.querySelector(".home-controls")?.remove();
  $("title").innerHTML = стр.заголовок;
  $("crumbs").innerHTML = (стр.крошки || []).map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join(" / ");
  $("view").innerHTML = стр.html;
  document.title = "Пульс · " + $("title").textContent.split(".")[0];
  подписатьТаблицы();
  if (document.documentElement.classList.contains("hide-sums")) hideSums(true);
  стр.после?.();
  bindBars($("view"));
  if (оживить) initMotion($("view"));
}
function заготовка(путь) {
  document.querySelector(".home-controls")?.remove();
  const о = ОБЛАСТИ[областьПути(путь.split("?")[0])];
  const найдено = о?.меню.find(([h]) => h === "#" + путь.split("?")[0])?.[1];
  const имя = найдено === "Обзор" ? о.имя : найдено;
  $("title").innerHTML = имя ? esc(имя) + "." : "&nbsp;";
  $("crumbs").innerHTML = "";
  $("view").innerHTML = '<div class="skeleton"><i class="big"></i><i></i><i></i></div>';
}
const сАнимацией = (f, можно) => можно && document.startViewTransition && !тихоДвигаться() ? document.startViewTransition(f) : f();
function естьВвод() {
  if (document.querySelector("dialog[open]")) return true;
  const view = $("view");
  if (document.querySelector(".plot-detail[open], .training[open]")) return true;
  if (view.querySelector("#goals-form:not([hidden]), #task-edit:not([hidden])")) return true;
  return [...view.querySelectorAll("input, textarea, select")].some((el) => {
    if (el.matches("[data-privacy]") || el.closest(".training")) return false;
    if (el === document.activeElement) return true;
    if (el.tagName === "SELECT") return el.selectedIndex !== Math.max(0, [...el.options].findIndex((x) => x.defaultSelected));
    if (el.type === "checkbox" || el.type === "radio") return el.checked !== el.defaultChecked;
    return el.value !== el.defaultValue;
  });
}
const recordVisit = startUsage();
async function показать({ тихо = false, наМесте = false } = {}) {
  const путь = location.hash.replace(/^#/, "") || "/";
  const чистый = путь.split("?")[0];
  const ключ = путь + "|" + дней;
  if (наМесте) {
    if (естьВвод()) return "editing";
    if (чистый.startsWith("/fin")) фин.сброситьКеш();
    if (чистый === "/matches") данные = null;
  }
  const мой = ++номерПоказа;
  const анимация = !тихо && поСсылке;
  поСсылке = false;
  const был = кешСтраниц.get(ключ);
  if (!тихо && !наМесте) {
    const переход = сАнимацией(() => {
      if (мой !== номерПоказа) return;
      оформить(путь, чистый);
      if (был) нарисовать(был.стр, { оживить: false });
      else заготовка(путь);
      scrollTo(0, был?.y || 0);
    }, анимация);
    текущийКлюч = ключ;
    if (переход) await переход.updateCallbackDone;
    if (мой !== номерПоказа) return;
  }
  const стр = await построить(путь, чистый);
  if (мой !== номерПоказа) return;
  if ((тихо || наМесте) && естьВвод()) return "editing";
  if ((тихо || наМесте) && стр.ошибка) return "error";
  const изменилась = наМесте || !был || был.стр.html !== стр.html || был.стр.заголовок !== стр.заголовок || JSON.stringify(был.стр.панель) !== JSON.stringify(стр.панель);
  if (!стр.ошибка) кешСтраниц.set(ключ, { стр, y: был?.y || 0 });
  if (изменилась) {
    const y = scrollY;
    нарисовать(стр, { оживить: !был });
    if (был || наМесте) scrollTo(0, y);
  }
  $("fresh").hidden = !данные?.собрано || областьПути(чистый) !== "social";
  if (данные?.собрано) $("fresh").lastElementChild.textContent = "обновлено " + new Date(данные.собрано).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
  if (!тихо && !наМесте && !стр.ошибка) recordVisit(путь);
  if (наМесте) return "ok";
}
addEventListener("scroll", () => {
  const з = кешСтраниц.get(текущийКлюч);
  if (з) з.y = scrollY;
}, { passive: true });
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
document.addEventListener("click", (e) => {
  const к = e.target.closest("[data-copy]");
  if (к) {
    e.preventDefault();
    if (к.dataset.copying) return;
    к.dataset.copying = "1";
    const children = [...к.childNodes];
    const done = (message) => {
      к.textContent = message;
      setTimeout(() => {
        к.replaceChildren(...children);
        delete к.dataset.copying;
      }, 1200);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(к.dataset.copy).then(() => done("Скопировано"), () => done("Не удалось скопировать"));
    else done("Не удалось скопировать");
    return;
  }
  if (e.target.closest("a")) return;
  const ряд = e.target.closest("[data-href]");
  if (ряд) location.hash = ряд.dataset.href.slice(1);
});
document.querySelectorAll("#period button").forEach((b) => b.onclick = () => {
  document.querySelectorAll("#period button").forEach((x) => x.classList.toggle("on", x === b));
  дней = Number(b.dataset.days);
  показать();
});
$("scrim").onclick = $("close-menu").onclick = () => меню(false);
$("burger").onclick = () => меню(true);
{
  let x0 = null, y0 = null;
  addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1 || e.target.closest(".plot")) {
      x0 = null;
      return;
    }
    const t = e.touches[0];
    x0 = t.clientX;
    y0 = t.clientY;
  }, { passive: true });
  addEventListener("touchend", (e) => {
    if (x0 == null) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - x0, dy = Math.abs(t.clientY - y0);
    const открыто = document.body.classList.contains("menu-open");
    if (!открыто && x0 < 28 && dx > 60 && dy < 50) меню(true);
    else if (открыто && dx < -60 && dy < 50) меню(false);
    x0 = null;
  }, { passive: true });
}
addEventListener("hashchange", () => показать());
initPrivacy();
new MutationObserver(() => {
  const root = document.documentElement;
  const field = document.querySelector("#person-panel [data-privacy]");
  if (field) field.value = !root.classList.contains("hide-sums") ? "all" : root.classList.contains("only-percent") ? "percent" : "money";
}).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
показать();
api("/api/inbox?days=30").then((x) => обновитьСчётчик(x.length)).catch(() => {
});
if (!["", "#", "#/"].includes(location.hash)) api("/api/matches").then((x) => обновитьСовпадения(x.кандидаты.length)).catch(() => {
});
const тянет = pullToRefresh(() => показать({ наМесте: true }));
setInterval(() => {
  if (!document.hidden && !тянет()) показать({ тихо: true });
}, 5 * 6e4);
дела.напомнить();
setInterval(дела.напомнить, 3e4);
document.addEventListener("visibilitychange", дела.напомнить);
