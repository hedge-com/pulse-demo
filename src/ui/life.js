import { choosePeriod, periodName } from "./dashboard.js";
import { lineChart } from "./charts.js";
import { health, sleepPhases } from "./health.js";
export function страницыЖизни({ $, esc, карточка, api }) {
  const NB = " ";
  const цел = (n) => n == null ? "—" : String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  const кг = (v) => v == null ? "—" : String(Math.round(v * 10) / 10).replace(".", ",");
  const дата = (iso) => (/* @__PURE__ */ new Date(iso + "T12:00:00Z")).toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: "UTC" });
  const датаМс = (ms) => new Date(ms).toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: "Europe/Moscow" });
  const полоса = (доля, класс = "") => `<div class="glow-bar ${класс}"><i class="go" style="--w:${Math.max(2, Math.min(100, Math.round((доля || 0) * 100)))}%"></i></div>`;
  const чис = (v, к = 0) => v == null ? "—" : String(Math.round(v * 10 ** к) / 10 ** к).replace(".", ",");
  const назад = (ms) => {
    if (!ms) return "—";
    const м = Math.round((Date.now() - ms) / 6e4);
    return м < 1 ? "только что" : м < 60 ? `${м} мин назад` : м < 1440 ? `${Math.round(м / 60)} ч назад` : датаМс(ms);
  };
  const КАК_ЧИТАТЬ = [
    ["Восстановление", "Насколько организм готов к нагрузке сегодня. Считается по ночным HRV, пульсу покоя, сну и дыханию — относительно твоей личной нормы, пока браслет собирает историю, оценка может отсутствовать. 67–100 — можно нагружаться, 34–66 — тренировка без рекордов, 0–33 — день на восстановление."],
    ["Нагрузка", "Сколько за день нагружено сердце, шкала 0–21. Она нелинейная: от 18 до 19 дойти намного труднее, чем от 8 до 9. До 10 — лёгкий день, 10–13 — умеренный, 14–17 — высокий, 18+ — максимальный. Хорошо, когда нагрузка совпадает с восстановлением."],
    ["HRV", "Вариабельность пульса: насколько различаются промежутки между ударами ночью (RMSSD, мс). Сравнивать только с собой: выше своей нормы — нервная система отдохнула; ниже на 10–20% — недосып, стресс, алкоголь, начало болезни или перетренированность."],
    ["Пульс покоя", "Самый низкий устойчивый пульс во сне. Чем ниже — тем лучше форма. Рост на 3–5 ударов от твоей нормы два дня подряд — сигнал усталости или болезни."],
    ["Сон", "Всего сна и фазы. Глубокий — восстановление тела (норма 15–25% сна), REM — мозг и память (20–25%), лёгкий — остальное. Эффективность — доля времени в кровати, которую ты спал: от 85% — хорошо."],
    ["Дыхание", "Частота дыхания во сне, обычно 12–20 в минуту, и она очень стабильна. Если выросла на 1+ от нормы — часто это первый признак простуды."],
    ["Температура кожи", "Абсолютная цифра мало что значит — важно отклонение от своей нормы. Плюс 0,5 °C и выше — организм с чем-то борется."]
  ];
  function графикПульса(ряд) {
    if (!ряд || ряд.length < 5) return '<div class="empty">Пульс появится после следующей синхронизации.</div>';
    return lineChart(ряд.map((x) => x.t), [{ name: "Пульс", unit: "уд/мин", values: ряд.map((x) => x.hr) }]);
  }
  function данныеБраслета(б) {
    if (!б?.есть) return { pulse: "", history: '<p class="dc-muted">Данные с браслета ещё не получены.</p>' };
    const с = б.сегодня || { сон: {} }, св = б.свои || {};
    const покоя = с.покоя ?? св.покояНочь;
    const два = (своё, их, ед = "", к = 0) => своё != null && их != null && Math.abs(своё - их) > 0.5 ? `<span class="dc-muted">свои ${чис(своё, к)}${ед} · приложение ${чис(их, к)}${ед}</span>` : "";
    const тренд = б.дни.filter((x) => x.восстановление != null || x.hrv != null || x.сон?.всего);
    const pulse = `<div class="grid4 g-small">
            <div class="dc-metric" data-reveal>Пульс покоя<b>${чис(покоя)}<span class="dc-unit"> уд/мин</span></b>${два(св.покояНочь, с.покоя) || '<span class="dc-muted">минимум во сне</span>'}</div>
            <div class="dc-metric" data-reveal>Последний пульс<b>${чис(б.пульсСейчас)}<span class="dc-unit"> уд/мин</span></b><span class="dc-muted">${назад(б.последнийЗамер)}</span></div>
            <div class="dc-metric" data-reveal>Температура кожи<b>${чис(б.температура, 1)}<span class="dc-unit"> °C</span></b><span class="dc-muted">важно отклонение от нормы</span></div>
            <div class="dc-metric" data-reveal>Дыхание<b>${чис(с.дыхание, 1)}<span class="dc-unit"> в мин</span></b><span class="dc-muted">${с.дыхание == null ? "считается по ночи" : "во сне"}</span></div>
          </div>` + карточка("Пульс за сутки", `по минутам · данные с телефона ${назад(б.обновлено)}${б.батарея ? ` · браслет ${Math.round(б.батарея.процент)}%${б.батарея.заряжается ? ", заряжается" : ""}` : ""}`, графикПульса(б.пульс));
    const history = "<details><summary>По дням · " + тренд.length + "</summary>" + карточка("По дням", `${тренд.length} дн.`, тренд.length ? `<table><tr class="dc-muted"><td></td><td class="n">Восст.</td><td class="n">HRV</td><td class="n">Покоя</td><td class="n">Сон</td><td class="n">Нагр.</td></tr>${тренд.slice().reverse().slice(0, 14).map((x) => `<tr><td>${дата(x.день)}</td><td class="n">${чис(x.восстановление)}</td><td class="n">${чис(x.hrv)}</td><td class="n">${чис(x.покоя)}</td><td class="n">${x.сон?.всего ? чис(x.сон.всего / 3600, 1) : "—"}</td><td class="n">${чис(x.нагрузка, 1)}</td></tr>`).join("")}</table>` : '<div class="empty">Появится после первой ночи.</div>') + "</details><details><summary>Как читать показатели</summary>" + карточка("Как читать", "коротко о каждой цифре", `<div class="howto">${КАК_ЧИТАТЬ.map(([т, о]) => `<details><summary>${т}</summary><p>${о}</p></details>`).join("")}</div>`) + "</details>";
    return { pulse, history };
  }
  const страницы = {
    async "/health"() {
      const з = await api("/api/health");
      const п = з.профиль, е = з.питание;
      const food = `<details><summary>История записей</summary><div class="two">
                  <div class="dc-metric" data-reveal>Калории в день<b>${цел(е.ср7.ккал)}<span class="dc-unit"> ккал</span></b><span>за прошлые 7 дней с записями</span></div>
                  <div class="dc-metric" data-reveal>Белок в день<b>${цел(е.ср7.белок)}<span class="dc-unit"> г</span></b><span>за прошлые 7 дней с записями</span></div></div>` + карточка("Питание по дням", `серия записей: ${е.серия} дн. подряд`, е.ряд.length ? `<table class="click">${е.ряд.slice().reverse().slice(0, 14).map((x) => `<tr data-href="#/health/day/${x.день}"><td>${дата(x.день)}<span class="sub">${x.приёмов} приёмов · белок ${цел(x.белок)} г</span></td><td class="n">${цел(x.ккал)} ккал${полоса(x.ккал / п.ккал, x.ккал > п.ккал * 1.1 ? "over" : "")}</td></tr>`).join("")}</table>` : '<div class="empty">Записей нет.</div>') + "</details>";
      return {
        заголовок: "Здоровье",
        панель: з,
        html: '<div class="pd" id="health-panel"></div>',
        после() {
          health($("health-panel"), з, { food, choosePeriod, periodName, phases: sleepPhases, ...данныеБраслета(з.браслет) });
        }
      };
    }
  };
  async function страницаДня(дата2) {
    const д = await api("/api/health/day/" + дата2);
    if (д.ошибка) return { заголовок: "Нет записей", html: `<div class="empty">${esc(д.ошибка)}</div>`, крошки: [["#/health", "Здоровье"]] };
    const т = д.totals || {};
    return {
      заголовок: `${дата2.split("-").reverse().join(".")} <span>питание и заметки дня</span>`,
      крошки: [["#/health", "Здоровье"]],
      html: `<div class="grid4"><div class="fhero dc-layer"><small>Итого</small><b class="dc-big">${цел(т.kcal)}<span class="dc-unit"> ккал</span></b><span>Б ${цел(т.protein)} · Ж ${цел(т.fat)} · У ${цел(т.carbs)}</span></div>
              <div class="dc-metric">Вес<b>${кг(д.weight)}</b><span class="dc-muted">кг</span></div><div class="dc-metric">Тренировка<b style="font-size:16px">${esc(typeof д.workout === "string" ? д.workout : д.workout?.name || "—")}</b></div><div class="dc-metric">Шаги<b>${цел(д.steps)}</b></div></div>` + карточка("Что ел", `${(д.meals || []).length} позиций`, (д.meals || []).length ? `<table><tr><th>Блюдо</th><th class="n">Ккал</th><th class="n">Б</th><th class="n">Ж</th><th class="n">У</th></tr>${д.meals.map((x) => `<tr><td>${esc(x.name)}<span class="sub">${esc(x.mealType || "")} ${esc(x.time || "")}</span></td><td class="n">${цел(x.kcal)}</td><td class="n">${цел(x.protein)}</td><td class="n">${цел(x.fat)}</td><td class="n">${цел(x.carbs)}</td></tr>`).join("")}</table>` : '<div class="empty">Нет записей.</div>') + (д.notes ? карточка("Заметки", "", `<p style="margin:0">${esc(typeof д.notes === "string" ? д.notes : JSON.stringify(д.notes))}</p>`) : "")
    };
  }
  return { страницы, страницаДня };
}
export function здоровьеНаГлавной({ вес, браслет: б } = {}) {
  const кг = вес == null ? null : String(вес).replace(".", ",") + " кг";
  if (!б) return { значение: кг || "—", подпись: "Вес, питание, тренировки" };
  const мин = Math.round(б.сон / 60);
  const время = б.обновлено && new Date(б.обновлено).toLocaleString("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
  const описание = [
    мин ? б.предварительно ? "Сон предварительно" : "Сон" : "Нет сна за сегодня",
    б.восстановление != null && "Восстановление " + Math.round(б.восстановление) + "%",
    мин && кг,
    время && "Синхронизация " + время
  ];
  return {
    значение: мин ? Math.floor(мин / 60) + " ч " + String(мин % 60).padStart(2, "0") + " мин" : кг || "—",
    подпись: описание.filter(Boolean).join(" · ")
  };
}
