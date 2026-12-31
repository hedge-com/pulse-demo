import { esc, fmt, date } from "./health.js";
const tags = [
  ["Полив и свет", /^(полив\p{L}*|поли[вт]\p{L}*|вод[аыуе]|лампа|лампу|лампы|свет\p{L}*|окно)$/u],
  ["Уход за растениями", /^(лист\p{L}*|корн\p{L}*|пересад\p{L}*|перлит\p{L}*|пыль)$/u],
  ["Растения", /^(монстер\p{L}*|орхиде\p{L}*|кактус\p{L}*|мят[аыу]|розмарин\p{L}*|хлорофитум\p{L}*|черенок|растени\p{L}*)$/u],
  ["Балкон своими руками", /^(полк[аиу]|уголк\p{L}*|автополив\p{L}*|горшок|керамзит\p{L}*)$/u],
  ["Гайды и встречи", /^(гайд\p{L}*|встреч\p{L}*)$/u]
];
export function topics(person) {
  const result = /* @__PURE__ */ new Map();
  const rows = [...person.сообщения, ...person.комментарии.filter((x) => !x.поНику)].sort((a, b) => b.когда - a.когда);
  for (const row of rows) {
    const words = String(row.текст || "").replace(/https?:\/\/\S+|@[\w.]+/gi, "").toLowerCase().match(/[\p{L}\d]+/gu) || [];
    for (const [name, pattern] of tags) {
      const word = words.find((w) => pattern.test(w));
      if (!word) continue;
      if (!result.has(name)) result.set(name, []);
      result.get(name).push({ row, word });
    }
  }
  return [...result].sort((a, b) => b[1].length - a[1].length);
}
export function discussionCard(person) {
  const list = topics(person);
  const entries = [...person.сообщения, ...person.комментарии].sort((a, b) => b.когда - a.когда);
  const latest = entries.find((x) => x.пост && !x.поНику);
  const excerpt = ({ row, word }) => {
    const text = row.текст;
    const i = Math.max(0, text.toLowerCase().indexOf(word) - 38);
    const part = (i ? "…" : "") + text.slice(i, i + 120) + (text.length > i + 120 ? "…" : "");
    const link = row.пост ? `<a href="#/post/${row.пост}">К посту ›</a>` : "Группа";
    return `<p>${esc(part)}<small>${date(new Date(row.когда + 108e5).toISOString().slice(0, 10))} · ${link}</small></p>`;
  };
  if (!list.length && !latest) return "";
  return `<section class="pd px-page social-chat">
        ${latest ? `<a href="#/post/${latest.пост}" class="px-row"><span>Последнее обсуждение<small>${esc(latest.текст.slice(0, 100))}</small></span><i>К посту ›</i></a>` : ""}
        ${list.length ? "<h2>О чём пишет</h2><small>По словам в сообщениях. Цифра показывает, в скольких сообщениях встречается тема.</small>" : ""}
        ${list.map(([name, rows]) => `<details><summary>${name}<b>${rows.length}</b></summary>${rows.slice(0, 3).map(excerpt).join("")}</details>`).join("")}
        </section>`;
}
export function withComments(value, c) {
  return c?.замеров ? (value ?? 0) + c.просмотры : value;
}
export function postTotals(posts) {
  const sum = (k) => {
    const values = posts.map((p) => p[k]).filter(Number.isFinite);
    return { total: values.length ? values.reduce((a, b) => a + b, 0) : null, n: values.length };
  };
  const views = posts.map((x) => x.просмотры).filter(Number.isFinite).sort((a, b) => a - b);
  const middle = Math.floor(views.length / 2);
  return {
    views: sum("просмотры"),
    replies: sum("ответы"),
    reactions: sum("реакции"),
    median: !views.length ? null : views.length % 2 ? views[middle] : (views[middle - 1] + views[middle]) / 2
  };
}
export function accountLink(x) {
  if (x.площадка === "telegram" && Number.isSafeInteger(x.id) && x.id > 0) return "#/person/" + x.id;
  if (x.площадка === "threads" && /^[a-zA-Z0-9._]{1,64}$/.test(x.ник || "")) return "#/who/" + encodeURIComponent(x.ник) + "/threads";
  return x.пост ? "#/post/" + x.пост : "";
}
export function writers(activity, network) {
  return activity.filter((x) => network === "all" || x.площадка === network);
}
export function activityRow(x, dateTime) {
  const href = accountLink(x), name = x.имя || (x.ник ? "@" + x.ник : "Без имени");
  return `<div class="social-writer">
        <a ${href ? 'href="' + href + '"' : ""}><span>${esc(name)}</span><b>${fmt(x.сообщений)} сообщ.</b></a>
        <small>${x.площадка === "telegram" ? "Telegram" : "Threads"} · ${dateTime(x.когда)}</small>
        <div>${esc(x.последнее || "Без текста")}</div>
        ${x.пост ? `<a href="#/post/${x.пост}">К обсуждению ›</a>` : ""}</div>`;
}
export function byTopic(posts) {
  const groups = /* @__PURE__ */ new Map();
  for (const post of posts) {
    const name = post.тема || "Без рубрики";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(post);
  }
  return [...groups].map(([name, items]) => ({ name, size: items.length, ...postTotals(items) })).sort((a, b) => (b.median ?? -1) - (a.median ?? -1) || b.size - a.size);
}
export function perThousand(posts, key) {
  let n = 0, views = 0, actions = 0;
  for (const p of posts) {
    if (!Number.isFinite(p.просмотры) || p.просмотры <= 0 || !Number.isFinite(p[key]) || p[key] < 0) continue;
    views += p.просмотры;
    actions += p[key];
    n++;
  }
  return { n, value: n ? 1e3 * actions / views : null };
}
