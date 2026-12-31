import { blogView, saveIdea } from "./blog.js";
import { postTotals, withComments, activityRow, writers, byTopic, perThousand } from "./social-insights.js";
import { lineChart } from "./charts.js";
import { esc, fmt, date } from "./health.js";
const labels = { all: "Все", telegram: "Telegram", threads: "Threads" };
const order = { просмотры: "Просмотры", ответы: "Ответы", реакции: "Реакции" };
const ui = { topic: "", query: "", author: "", limit: 10, frequency: "recent", network: "all", area: "audience", sort: "просмотры" };
const tabs = (key, values) => '<div class="px-switch">' + Object.entries(values).map(([v, name]) => `<button data-choice="${key}" value="${v}" aria-pressed="${ui[key] === v}">${name}</button>`).join("") + "</div>";
const signed = (n) => n == null ? "—" : `<span class="${n > 0 ? "px-up" : n < 0 ? "px-down" : ""}">${n > 0 ? "+" : ""}${fmt(n)}</span>`;
const heading = (name, sub = "") => `<div class="pd-top"><h2>${name}</h2>${sub}</div>`;
const item = (name, value, note = "", href = "") => {
  const tag = href ? "a" : "div";
  return `<${tag} class="px-row" ${href ? 'href="' + href + '"' : ""}><span>${esc(name)}${note ? "<small>" + esc(note) + "</small>" : ""}</span>
        <span>${value}${href ? " <i>›</i>" : ""}</span></${tag}>`;
};
export function audience(rows, network) {
  const keys = network === "all" ? rows.some((x) => Object.hasOwn(x, "instagram")) ? ["telegram", "threads", "instagram"] : ["telegram", "threads"] : [network];
  const series = rows.map((d) => keys.every((k) => Number.isFinite(d[k])) ? keys.reduce((s, k) => s + d[k], 0) : null);
  const valid = series.filter(Number.isFinite);
  const delta = valid.length > 1 ? valid.at(-1) - valid[0] : null;
  return {
    series,
    latest: valid.at(-1),
    delta,
    percent: delta != null && valid[0] > 0 ? delta * 100 / valid[0] : null,
    from: rows[series.findIndex(Number.isFinite)]?.день,
    to: rows[series.findLastIndex(Number.isFinite)]?.день
  };
}
export function rankPosts(posts, network, sort) {
  return posts.filter((x) => network === "all" || x.площадка === network).sort((a, b) => (b[sort] ?? -1) - (a[sort] ?? -1) || b.когда - a.когда);
}
export function socialOverview(data, posts, { dateTime, sourceTable, adTable, people, joinChart, activity, previous, blog, respond, layout = "hybrid" }) {
  const history = data.подписчики;
  const source = () => {
    if (ui.network === "threads") return heading("Источники") + '<p>Источники подписок доступны для канала Telegram.</p><button class="pulse-link" data-choice="network" value="telegram">Открыть Telegram ›</button>';
    const joined = data.вступления.поДням;
    const total = (k) => joined.reduce((n, x) => n + (x[k] || 0), 0);
    const sources = /* @__PURE__ */ new Map();
    for (const day of joined) for (const [k, v] of Object.entries(day.источники || {})) sources.set(k, (sources.get(k) || 0) + v);
    const channels = [...sources].sort((a, b) => b[1] - a[1]);
    const ads = data.реклама?.ссылки || [];
    const adSum = (k) => ads.reduce((n, x) => n + (x[k] || 0), 0);
    const clicks = adSum("переходов"), subs = adSum("подписались");
    return heading("Подписки Telegram", '<a href="#/telegram">Канал ›</a>') + item("Пришли", signed(total("пришли"))) + item("Ушли", signed(-total("ушли"))) + (channels.length ? channels.map(([k, v]) => item(k, fmt(v))).join("") : "<small>Нет данных об источниках</small>") + `<details><summary>По дням и ссылкам</summary><div class="px-table">${joinChart()}<p>По ссылкам за всё время наблюдений</p>${sourceTable()}</div></details>` + heading("Эффективность рекламы", '<a href="#/ads">Креативы ›</a>') + (ads.length ? item("Подписались", fmt(subs), fmt(clicks) + " переходов") + item("Конверсия", clicks ? fmt(100 * subs / clicks, 1) + " %" : "—") + `<details><summary>Сравнить ссылки</summary><div class="px-table">${adTable()}</div></details>` : "<small>Рекламы за период не было</small>") + item("Гайды", "", "Читатели и подписки", "#/guides") + item("Instagram", "", "Публикации, аудитория и переходы", "#/instagram");
  };
  function draw(root) {
    const { network, sort, area } = ui;
    const a = audience(history, network);
    const ranked = rankPosts(posts, network, sort);
    const contacts = writers(Array.isArray(activity) ? activity : [], network);
    const total = postTotals(ranked);
    const comments = network === "telegram" ? null : data.комментарии;
    const allViews = withComments(total.views.total, comments);
    const post = (p) => item(
      (p.текст || "Без текста").slice(0, 95),
      fmt(p[sort]),
      (labels[p.площадка] || p.площадка) + " · " + dateTime(p.когда) + (p.тема ? " · " + p.тема : "") + (sort === "ответы" ? " · " + fmt(p.просмотры) + " просм." : " · " + fmt(p.ответы) + " отв."),
      "#/post/" + p.id
    );
    const jump = (area2, name) => `<button class="pulse-link" data-choice="area" value="${area2}">${name} ›</button>`;
    const empty = "<p>За период пока нет публикаций.</p>";
    const title = network === "all" ? "Подписки на трёх площадках" : labels[network];
    const leader = () => heading("Лидер · " + order[sort].toLowerCase(), jump("posts", "Все посты")) + (ranked[0] && ranked[0][sort] != null ? post(ranked[0]) : "<small>Нет замеров за период.</small>");
    const figure = (label, value, n) => `<span><small>${label}</small><b>${fmt(value)}</b>${n != null && n < ranked.length ? `<small>${n} из ${ranked.length} постов</small>` : ""}</span>`;
    const figures = () => `<div class="social-figures">
            ${figure("Посты", ranked.length)}${figure("Просмотры", allViews, total.views.n)}${figure("Ответы", total.replies.total, total.replies.n)}</div>` + (comments?.всего ? item("Комментарии под чужими постами", fmt(comments.просмотры) + " просм.", "Threads · " + fmt(comments.всего) + " · уже в сумме просмотров", "#/threads") : "");
    const growth = () => heading(title, a.to ? "<small>" + date(a.from) + " — " + date(a.to) + "</small>" : "") + `<div class="social-growth"><div class="px-num">${fmt(a.latest)} <small>подписок</small></div>
            <div>${signed(a.delta)} ${a.percent == null ? "" : " · " + signedPercent(a.percent)}</div></div>` + (a.delta == null ? "<small>Для динамики нужны два замера</small>" : lineChart(history.map((x) => x.день), [{ name: title, values: a.series }], { profile: true }));
    const channels = () => network === "all" ? ["telegram", "threads", "instagram"].map((k) => {
      const v = audience(history, k);
      return item(labels[k] || "Instagram", signed(v.delta) + (v.percent == null ? "" : " · " + signedPercent(v.percent)), fmt(v.latest) + " подписок" + (v.to ? " · " + date(v.to) : ""), "#/" + k);
    }).join("") + "<small>Один человек может быть подписан на несколько площадок.</small>" : item("Публикации", fmt(ranked.length), "Перейти на площадку", "#/" + network);
    const relation = () => heading("Просмотры и подписки") + (data.динамика || []).filter((x) => network === "all" || x.key === network).map((x) => item(
      labels[x.key] || "Instagram",
      x.r == null ? "—" : fmt(x.r, 2),
      (x.key === "instagram" ? "Новые подписки Meta" : "Чистый прирост") + " · дней с парой замеров " + x.n + " из " + x.days + (x.withoutPeak != null ? " · без пика " + date(x.peak) + " значение " + fmt(x.withoutPeak, 2) : ""),
      "#/" + x.key
    )).join("") + "<small>Корреляция от −1 до +1. Положительное значение означает, что просмотры и подписки чаще растут вместе. Пропуски исключены. Нужны хотя бы 7 дней с изменениями обоих показателей. Связь не доказывает причину.</small>";
    const latest = contacts.find((x) => x.пост) || contacts[0];
    const discussion = () => heading("Обсуждения", jump("writers", "Люди")) + (latest ? activityRow(latest, dateTime) : "<small>Нет сообщений с известным автором.</small>");
    const comparison = () => {
      if (!Array.isArray(previous)) return "";
      const prior = previous.filter((x) => network === "all" || x.площадка === network);
      const old = postTotals(prior), prev = audience(data.прошлыеПодписчики || [], network);
      const full = (x) => x.delta != null && Date.parse(x.to) - Date.parse(x.from) === data.дней * 864e5;
      const both = full(a) && full(prev) && prev.to === a.from;
      const row = (name, now, was, prec = 0, ok = true) => {
        const d = now == null || was == null || !ok ? null : now - was;
        return `<span>${name}</span><b>${fmt(was, prec)}</b><b>${fmt(now, prec)}</b><b>${d == null ? "—" : d === 0 ? "0" : `<span class="${d > 0 ? "px-up" : "px-down"}">${d > 0 ? "+" : ""}${fmt(d, prec)}</span>`}</b>`;
      };
      const sample = (k, name) => row(name, total[k].total, old[k].total, 0, total[k].n === ranked.length && old[k].n === prior.length);
      return `<details class="social-compare"><summary>Сравнить с предыдущими ${data.дней} днями</summary>
                <div class="social-grid"><small>Показатель</small><small>Было</small><small>Сейчас</small><small>Разница</small>
                ${row("Прирост", a.delta, prev.delta, 0, both)}
                ${row("Посты", ranked.length, prior.length)}
                ${row("Просмотры", allViews, withComments(old.views.total, comments?.прошлые), 0, total.views.n === ranked.length && old.views.n === prior.length)}${sample("reactions", "Реакции")}${sample("replies", "Ответы")}
                ${row("Медиана", total.median, old.median, 1)}
                </div><small>Просмотры есть у ${total.views.n} из ${ranked.length} постов, ранее у ${old.views.n} из ${prior.length}. Медиана по доступным замерам. Для неполных сумм разница скрыта.</small>
                <small>У старых публикаций было больше времени набрать просмотры.</small>
                ${both ? "" : "<small>Для точного сравнения прироста нужны замеры на границах обоих периодов.</small>"}</details>`;
    };
    const spotlight = () => {
      const first = ranked[0], value = sort === "ответы" ? total.replies : sort === "реакции" ? total.reactions : total.views;
      const share = value.total > 0 ? 100 * first[sort] / value.total : null;
      return '<section class="social-block">' + leader() + (share != null ? `<div class="social-share"><i style="width:${share}%"></i></div><small>${fmt(share, 1)}% от суммы по постам с замерами</small>` : "") + "</section>";
    };
    const stats = () => {
      if (layout === "hybrid") return growth() + channels() + (network === "all" ? heading("Публикации Telegram и Threads") : "") + figures() + comparison() + spotlight() + discussion();
      if (layout === "posts") return figures() + spotlight() + discussion() + growth() + channels();
      if (layout === "people") return heading("Кто пишет", jump("writers", "Все авторы")) + (contacts.length ? '<section class="social-block">' + contacts.slice(0, 2).map((x) => activityRow(x, dateTime)).join("") + "</section>" : "<small>Нет известных авторов</small>") + figures() + leader() + "<details><summary>Рост аудитории</summary>" + growth() + channels() + "</details>";
      return '<section class="social-block">' + growth() + "</section>" + channels() + (network === "all" ? heading("Посты Telegram и Threads") : "") + figures() + leader() + discussion();
    };
    const search = (key, placeholder) => `<input type="search" class="social-search" data-filter="${key}" placeholder="${placeholder}" aria-label="${placeholder}" value="${esc(ui[key])}">`;
    const matches = (query, ...values) => !query || values.join(" ").toLowerCase().includes(query.trim().replace(/^@/, "").toLowerCase());
    const results = () => {
      const users = area === "writers";
      const rows = users ? contacts.filter((x) => matches(ui.author, x.имя, x.ник, x.последнее)) : ranked.filter((x) => (!ui.topic || ui.topic === (x.тема || "Без рубрики")) && matches(ui.query, x.текст, x.тема));
      if (users && ui.frequency === "active") rows.sort((x, y) => y.сообщений - x.сообщений || y.когда - x.когда);
      return `<small>${users ? "Аккаунтов" : "Публикаций"} · ${rows.length}</small>` + (rows.length ? rows.slice(0, ui.limit).map((x) => users ? activityRow(x, dateTime) : post(x)).join("") : users && !Array.isArray(activity) ? "<p>Не удалось загрузить обсуждения.</p>" : !users && !ranked.length ? empty : "<p>По этому фильтру ничего нет.</p>") + (rows.length > ui.limit ? '<button class="pulse-link" data-more>Показать ещё ›</button>' : "");
    };
    const feed = () => `<div class="social-results">${results()}</div>`;
    const themes = () => ranked.length ? `<details class="post-themes"><summary>Какие темы читают</summary>
            <small>Справа медиана просмотров. Нажми на тему, чтобы увидеть публикации.</small>
            ${byTopic(ranked).map((t) => `<button data-choice="topic" value="${esc(t.name)}">
                <span>${esc(t.name)}<small>С замером ${t.views.n} из ${t.size} · ответов ${fmt(t.replies.total)}</small></span><b>${fmt(t.median, 1)} ›</b>
            </button>`).join("")}</details>` : "";
    const matchesTopic = (p) => !ui.topic || (p.тема || "Без рубрики") === ui.topic;
    const efficiency = () => {
      const currentPosts = ranked.filter(matchesTopic);
      const summary = postTotals(currentPosts);
      const latest2 = (ui.topic ? "<small>Рубрика «" + esc(ui.topic) + "»</small>" : "") + item("Медиана просмотров", fmt(summary.median, 1), "Последний замер · " + summary.views.n + " из " + currentPosts.length) + item("Реакции", fmt(summary.reactions.total), "Последний замер · " + summary.reactions.n + " из " + currentPosts.length);
      const platforms = network === "all" ? ["telegram", "threads"] : [network];
      return latest2 + platforms.map((id) => {
        const match = (p) => p.площадка === id && matchesTopic(p);
        const now = ranked.filter(match), prev = (previous || []).filter(match);
        if (!now.length) return "";
        const recent = now.map((p) => p.сутки).filter(Boolean);
        const before = prev.map((p) => p.сутки).filter(Boolean);
        const metric = (label, current, old) => {
          const note = "Замеры · " + current.n + " из " + now.length + (old.n ? " · ранее " + fmt(old.value, 2) + " (" + old.n + " из " + prev.length + ")" : " · нет прошлых замеров");
          return item(label, fmt(current.value, 2), note);
        };
        const median = (posts2) => {
          const t = postTotals(posts2);
          return { n: t.views.n, value: t.median };
        };
        const rate = (key, label) => metric(label, perThousand(recent, key), perThousand(before, key));
        return heading(labels[id], "<small>Через 24 часа</small>") + metric("Медиана просмотров", median(recent), median(before)) + rate("реакции", id === "threads" ? "Лайки на 1 000 просмотров" : "Реакции на 1 000 просмотров") + (id === "threads" ? rate("ответы", "Ответы на 1 000 просмотров") : "");
      }).join("");
    };
    const cards = () => figures() + tabs("sort", order) + comparison() + `<details><summary>Эффективность постов</summary>
            ${efficiency()}
            <small>Сравнение с предыдущим периодом той же длины. Суточные замеры берём с допуском 15 минут. На тысячу учитываем посты с обоими замерами и ненулевыми просмотрами.</small></details>` + themes() + (ui.topic ? `<button class="pulse-link" data-choice="topic" value="">${esc(ui.topic)} · Снять фильтр ×</button>` : "") + heading(network === "all" ? "Публикации Telegram и Threads" : "Публикации", "<small>" + order[sort] + "</small>") + search("query", "Поиск по тексту или теме") + feed();
    const readers = () => tabs("frequency", { recent: "Недавние", active: "По активности" }) + heading("Кто пишет", '<a href="#/people">Все контакты ›</a>') + "<small>Авторы сообщений в группе и ответов в Threads за период. Свои ответы исключены.</small>" + search("author", "Имя, ник или последнее сообщение") + feed() + '<details><summary>Новые люди</summary><div class="px-table">' + people() + "</div></details>";
    root.innerHTML = tabs("network", labels) + '<a class="pulse-link" href="#/instagram">Instagram · Reels и аудитория ›</a>' + tabs("area", { audience: "Обзор", posts: "Посты", writers: "Люди", sources: "Источники" }) + (area === "audience" && network === "all" ? blogView(blog) : "") + (area === "audience" ? stats() + relation() : area === "posts" ? cards() : area === "writers" ? readers() : source()) + '<div class="px-shortcuts"><a href="#/inbox">Входящие</a><a href="#/people">Контакты</a><a href="#/ads">Реклама</a></div>';
    root.oninput = (e) => {
      const key = e.target.dataset.filter;
      if (!key) return;
      ui[key] = e.target.value;
      ui.limit = 10;
      root.querySelector(".social-results").innerHTML = results();
    };
    root.onclick = (e) => {
      const idea = e.target.closest("button[data-idea]");
      if (idea) return saveIdea(idea, respond);
      if (e.target.closest("[data-more]")) {
        ui.limit += 10;
        root.querySelector(".social-results").innerHTML = results();
        return;
      }
      const b = e.target.closest("button[data-choice]");
      if (!b) return;
      if (b.dataset.choice === "network" || b.dataset.choice === "topic" || b.dataset.choice === "area" && b.classList.contains("pulse-link")) {
        ui.query = ui.author = ui.topic = "";
      }
      ui[b.dataset.choice] = b.value;
      ui.limit = 10;
      draw(root);
    };
  }
  return {
    заголовок: "Соцсети",
    панель: [data.собрано, posts.length],
    html: '<div class="pd px-page" id="px-social"></div>',
    после() {
      const period = document.getElementById("period");
      const header = document.createElement("div");
      header.className = "home-controls social-controls";
      header.innerHTML = '<select aria-label="Период для соцсетей">' + [7, 30, 90].map((n) => `<option value="${n}" ${n === data.дней ? "selected" : ""}>${n} дней</option>`).join("") + "</select>";
      header.firstChild.onchange = (e) => period.querySelector('[data-days="' + e.target.value + '"]').click();
      document.querySelector(".top").append(header);
      draw(document.getElementById("px-social"));
    }
  };
}
function signedPercent(v) {
  return `<span class="${v > 0 ? "px-up" : v < 0 ? "px-down" : ""}">${v > 0 ? "+" : ""}${fmt(v, 2)} %</span>`;
}
