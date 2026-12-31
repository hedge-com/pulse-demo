import { esc, fmt, date } from "./health.js";
import { lineChart } from "./charts.js";
const names = { telegram: "Telegram", threads: "Threads" };
const day = (at) => new Date(at + 108e5).toISOString().slice(0, 10);
const sign = (n) => n == null ? "—" : (n > 0 ? "+" : "") + fmt(n);
const row = (label, n, note = "") => '<div class="px-row"><span>' + esc(label) + (note ? "<small>" + esc(note) + "</small>" : "") + "</span><b>" + esc(n) + "</b></div>";
function idea(p) {
  const button = (value, label) => '<button type="button" class="pulse-link" data-idea="' + value + '">' + label + "</button>";
  const controls = p.ссылка ? "Пост привязан" : p.решение === "принято" ? '<input type="url" aria-label="Ссылка на опубликованный пост" placeholder="Ссылка на пост"> ' + button("ссылка", "Сохранить ссылку") : button("принято", "Попробую") + "　" + button("отклонено", "Пропустить");
  return '<div class="social-block" data-proposal="' + esc(p.day) + '"><small>' + date(p.day) + " · " + names[p.площадка] + " · " + esc(p.формат) + " · до " + date(day(p.срок)) + "</small><h3>" + esc(p.тема) + "</h3><p>" + esc(p.комментарий) + "</p><p>Гипотеза · " + esc(p.гипотеза) + "</p>" + [24, 72].map((h) => row(h + " ч · медиана " + fmt(p.база[h]), fmt(p.итоги?.[h]?.значение), "Просмотры")).join("") + "<div>" + controls + '</div><small role="status"></small></div>';
}
function post(p) {
  const text = row(p.title || names[p.platform], sign(p.delta), (p.title ? names[p.platform] + " · " : "") + (p.kind === "comment" ? "комментарий · " : "") + date(day(p.publishedAt)) + (p.old ? " · из архива" : " · новый"));
  return '<a style="display:block;color:inherit" href="#/post/' + esc(p.id) + '">' + text + "</a>";
}
export const metricsHead = '<div class="daily-metrics"><small>Площадка</small><small>Просмотры</small><small>Подписчики</small></div>';
export function metrics(r) {
  const value = (n, delta, views) => '<span style="text-align:right"><b style="font-size:' + (views ? "1.14em;color:var(--accent)" : "1em") + '">' + fmt(n) + '</b> <small class="' + (delta > 0 ? "px-up" : delta < 0 ? "px-down" : "") + '">' + sign(delta) + "</small></span>";
  return '<div class="daily-metrics"><span>' + esc(r.name) + "</span>" + value(r.views, r.viewChange, true) + value(r.value, r.change, false) + "</div>" + (r.commentViews != null ? '<small style="display:block">' + esc(r.name) + " · комментарии под чужими постами · " + fmt(r.commentViews) + " просм." + (r.newComments ? " · новых " + fmt(r.newComments) : "") + "</small>" : "");
}
export function blogView(d) {
  if (!d) return "";
  const dates = Array.from({ length: 14 }, (_, i) => day(Date.parse(d.date) + (i - 13) * 864e5));
  const a = d.attribution;
  return '<section class="social-block"><div class="pd-top"><h2>За ' + date(d.date) + "</h2><small>МСК</small></div>" + (d.since ? "<small>Telegram и Threads · Неполный день · с " + new Date(d.since).toLocaleTimeString("ru", { timeZone: "Europe/Moscow" }) + " до полуночи МСК</small>" : "") + metricsHead + d.rows.map(metrics).join("") + (d.instagramDay ? '<a style="display:block;color:inherit" href="#/instagram">' + metrics({ ...d.instagramDay, name: "Instagram", value: d.instagramDay.followers }) + "</a><small>Instagram · сутки Meta · охват " + fmt(d.instagramDay.reach) + (d.instagramDay.early ? " · предварительно" : "") + "</small>" : "") + '<small style="display:block">Под цифрами — изменение просмотров к предыдущим суткам и подписчиков между замерами. Прочерк — нет сравнения.</small>' + d.rows.map((r) => (r.values.filter(Number.isFinite).length > 1 ? lineChart(dates, [{ name: r.name, values: r.values }], { mini: true }) : "") + (r.week != null ? row("За неделю", sign(r.week), "Прогноз к концу месяца · " + fmt(r.estimate)) : "") + (r.goal ? row("Цель · " + fmt(r.goal.target), fmt(r.goal.progress * 100, 1) + " %", "Нужно в день · " + fmt(r.goal.pace)) : "")).join("") + row("Telegram и Threads", fmt(d.views) + " просм.", sign(d.total) + " подписок · постов " + fmt(d.posts) + (d.streak != null ? " · дней роста подряд " + fmt(d.streak) : "")) + (d.top.length ? "<h3>Прирост просмотров</h3>" + d.top.map(post).join("") : "") + (a ? "<details><summary>Откуда пришли в Telegram</summary>" + row("Реклама", fmt(a.реклама)) + row("Подтверждённая органика", fmt(a.органика)) + row("Неизвестно", fmt(a.неизвестно)) + "</details>" : "") + "<details><summary>Реклама и гайды за 30 дней</summary>" + d.campaigns.map((c) => row(
    c.имя,
    fmt(c.подписались) + " из " + fmt(c.переходов),
    "Подписки по переходам · читали гайд " + fmt(c.читалиГайд) + " · дочитали " + fmt(c.дочитали) + (c.цена != null ? " · цена " + fmt(c.цена, 2) + " " + c.currency : "")
  )).join("") + "</details>" + d.weekly.map((w) => row(names[w.площадка] + " за неделю", sign(w.текущая.прирост), "Предыдущая · " + sign(w.прошлая.прирост) + " · проверено идей " + w.результаты.length)).join("") + d.updated.map((u) => u.hours.map((h) => row(u.topic, sign(u.results[h].разница), h + " ч · к медиане просмотров")).join("")).join("") + (d.evidence?.tested ? row(
    "Похожие опыты · " + names[d.evidence.platform],
    d.evidence.above + " из " + d.evidence.tested,
    d.evidence.format + " · " + d.evidence.form + " · выше медианы через 72 ч"
  ) : "") + (d.evidence?.generated ? row(
    "Материалы для рекомендации",
    d.evidence.examples + " прим.",
    "Правок автора · " + d.evidence.edits + " · публикаций Instagram в выборке · " + d.evidence.instagram
  ) : "") + d.ideas.slice().reverse().map(idea).join("") + "</section>";
}
export async function saveIdea(button, respond) {
  const box = button.closest("[data-proposal]");
  if (box.dataset.pending) return;
  box.dataset.pending = "1";
  const status = box.querySelector("[role=status]");
  status.textContent = "Сохраняю…";
  try {
    const result = await respond({ day: box.dataset.proposal, decision: button.dataset.idea, url: box.querySelector("input")?.value.trim() });
    if (!result?.ok) throw Error();
    location.reload();
  } catch {
    delete box.dataset.pending;
    status.textContent = "Проверь ссылку и обнови страницу, чтобы сверить решение.";
  }
}
