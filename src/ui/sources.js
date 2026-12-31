import { metrics, metricsHead } from "./blog.js";
import { instagramStats } from "./instagram-stats.js";
export function страницыОбзора({ api, esc, карточка, датаВремя, загрузитьСвод, int }) {
  const подпись = (s) => '<p class="dc-muted note">' + s + "</p>";
  const строка = (title, info, value = "", link = "") => {
    const body = `<span>${esc(title)}<small class="sub">${esc(info)}</small></span>${value}`;
    return link ? `<a class="quest task-row" href="${esc(link)}">${body} ↗</a>` : `<div class="quest task-row">${body}</div>`;
  };
  const сетка = (html) => '<div class="two">' + html + "</div>";
  return {
    async "/instagram"() {
      const [д, panel] = await Promise.all([загрузитьСвод(), api("/api/instagram/panel").catch(() => null)]);
      if (!д.переходы) throw Error("Сводка недоступна");
      const links = д.переходы.filter((x) => x.источник === "Инстаграм");
      const sum = (key) => links.reduce((n, x) => n + x[key], 0);
      const history = д.вступления.поДням.filter((d) => d.источники.Инстаграм).reverse();
      const joins = history.reduce((n, d) => n + d.источники.Инстаграм, 0);
      const metric = (title, value) => '<div class="dc-metric">' + title + "<b>" + (value == null ? "—" : int(value)) + "</b></div>";
      return {
        заголовок: "Инстаграм. <span>За " + int(д.дней) + " дн.</span>",
        крошки: [["#/social", "Соцсети"]],
        html: (panel?.daily ? карточка(
          "Instagram · " + esc(panel.daily.date),
          "По календарю Meta" + (panel.daily.early ? " · предварительно" : "") + " · снимок " + esc(датаВремя(panel.daily.at)) + " МСК",
          metricsHead + metrics({ ...panel.daily, name: "Instagram", value: panel.daily.followers }) + подпись("Под цифрами — изменение просмотров к предыдущим суткам и подписчиков между замерами.") + '<div class="grid4 g-small">' + [["Охват", "reach"], ["Посещения", "visits"], ["Подписки", "follows"]].map(([title, k]) => metric(title, panel.daily[k])).join("") + "</div>" + подпись("Подписки без вычета отписок. Прочерк означает, что данных нет.")
        ) : подпись("За вчера пока нет свежей выгрузки Meta.")) + (panel?.at ? карточка(
          "Профиль",
          "За 30 дней · снимок " + esc(датаВремя(panel.at)) + " МСК",
          '<div class="grid4 g-small">' + metric("Подписчики", panel.followers) + metric("Просмотры", panel.views) + metric("Зрители", panel.viewers) + metric("Взаимодействия", panel.interactions) + "</div>" + подпись("Посещения профиля · " + int(panel.visits) + " · Нажатия на ссылку · " + int(panel.clicks) + ". Снимок профессиональной панели Instagram.")
        ) : "") + instagramStats(panel?.insights, карточка) + '<div class="grid4 g-small">' + metric("Переходы", sum("переходов")) + metric("Из них подписок", sum("подписались")) + metric("Открыли гайд", sum("гайд")) + metric("Вступили в Telegram", joins) + "</div>" + сетка(карточка(
          "Ссылки из Instagram",
          links.length,
          links.map((x) => строка(x.ссылка, "Переходов · " + int(x.переходов) + " · Подписок · " + int(x.подписались) + " · Открытий гайда · " + int(x.гайд))).join("") || подпись("По ссылкам с метками переходов за период нет.")
        ) + карточка("Вступления в Telegram", joins, (history.map((x) => строка(x.день, "", int(x.источники.Инстаграм))).join("") || подпись("Вступлений за период нет.")) + подпись("Включает прямые приглашения и переходы по меткам. С подписками по ссылкам не суммируется."))) + подпись("За всё время из Instagram в Telegram вступили · " + int(д.вступления.поИсточникам.Инстаграм || 0) + '. <a href="#/inbox">Входящие →</a> · <a href="#/people">Люди →</a>')
      };
    }
  };
}
