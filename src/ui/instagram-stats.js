import { esc, fmt } from "./health.js";
const row = (name, value, note = "") => '<div class="px-row"><span>' + esc(name) + (note ? '<small class="sub">' + esc(note) + "</small>" : "") + "</span><b>" + esc(value) + "</b></div>";
const title = (p) => p.kind + " · " + p.when.slice(8, 10) + "." + p.when.slice(5, 7) + " в " + p.when.slice(-5);
const time = (at) => new Date(at).toLocaleString("ru", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
const seconds = (s) => s == null ? "—" : s < 60 ? s + " с" : Math.floor(s / 60) + " мин " + s % 60 + " с";
const percent = (rows) => rows.map((x) => row(x.label, fmt(x.value, 1) + " %")).join("");
export function instagramStats(info, card) {
  if (!info) return '<p class="dc-muted note">Нет свежего снимка контента и аудитории.</p>';
  const { posts, people, leaders } = info;
  const blocks = [];
  if (posts.length) {
    const byKind = [...new Set(posts.map((p) => p.kind))];
    const ranking = leaders.map((p) => row(title(p), "+" + fmt(p.delta), p.title)).join("");
    const total = (p) => row(title(p), fmt(p.views), p.title);
    const metrics = (p) => [
      ["Охват", p.reach],
      ["Взаимодействия", p.interactions],
      ["Реакции", p.likes],
      ["Комментарии", p.comments],
      ["Репосты", p.shares],
      ["Сохранения", p.saves],
      ["Ответы", p.replies],
      ["Подписки", p.follows],
      ["Клики", p.clicks]
    ].filter(([, n]) => n != null).map(([label, n]) => label + " " + fmt(n)).join(" · ");
    const detail = (p) => "<details><summary>" + esc(title(p)) + " · " + fmt(p.views) + " просм.</summary>" + (p.title ? "<p>" + esc(p.title) + "</p>" : "") + '<p class="dc-muted note">' + esc(metrics(p)) + "</p>" + (p.watch != null || p.average != null ? row("Смотрели всего", seconds(p.watch), "В среднем " + seconds(p.average)) : "") + (p.delta != null ? row("Прирост просмотров", "+" + fmt(p.delta)) : "") + "</details>";
    blocks.push(card(
      "Публикации Instagram",
      time(info.postsAt) + " МСК",
      "<small>По просмотрам на момент снимка · в таблице Meta " + posts.length + "</small>" + posts.filter((p) => p.views != null).slice(0, 3).map(total).join("") + (ranking ? "<h3>Прирост просмотров</h3>" + ranking : "") + '<p class="dc-muted note">' + (info.from ? "Сравнение с " + time(info.from) + " МСК. В росте учитываем только однозначные совпадения." : "Для прироста нужен второй снимок публикаций.") + "</p>" + byKind.map((k) => "<h3>" + esc(k) + "</h3>" + posts.filter((p) => p.kind === k).map(detail).join("")).join("") + "<small>Дата публикации указана по Meta. В деталях показаны доступные показатели.</small>"
    ));
  } else blocks.push("<p>Нет свежей таблицы публикаций.</p>");
  if (people) {
    blocks.push(card(
      "Аудитория Instagram",
      time(info.peopleAt) + " МСК",
      row("Женщины", fmt(people.women, 1) + " %") + row("Мужчины", fmt(people.men, 1) + " %") + "<h3>Возраст</h3>" + percent(people.ages) + "<h3>Города</h3>" + percent(people.cities) + "<h3>Страны</h3>" + percent(people.countries)
    ));
  } else blocks.push("<p>Нет свежей таблицы аудитории.</p>");
  return '<div class="two">' + blocks.join("") + "</div>";
}
