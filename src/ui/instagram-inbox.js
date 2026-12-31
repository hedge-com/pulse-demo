export function instagramArea(people = false) {
  return `<details class="dc-card" data-ig-area><summary class="dc-h small">Instagram · ${people ? "Люди" : "Direct и комментарии"}</summary>
        <div data-ig-body></div></details>`;
}
export function instagramView(data, people, esc, when, query = "") {
  if (!data || data.status === "unavailable") return "<p>Не удалось прочитать Instagram. Проверь доступ к аккаунту.</p>";
  if (data.status === "disconnected") return "<p>Для чтения комментариев и Direct нужен доступ Instagram.</p>";
  const rows = data.rows.filter((r) => !query || r.nick?.toLowerCase().includes(query));
  const text = (r) => `<div class="inbox-item"><div class="who">${esc(r.nick ? "@" + r.nick : "Без ника")}
        <span class="dc-muted">${r.kind === "direct" ? "Direct" : "Комментарий"} · ${esc(when(r.at))}</span>
        ${r.text.includes("?") ? '<span class="dc-badge">вопрос</span>' : ""}</div>
        <div class="text" style="overflow-wrap:anywhere">${esc(r.text || "Вложение без текста")}</div></div>`;
  const labels = { direct: "Direct", comment: "Комментарии" };
  const errors = (data.failed || []).map((k) => labels[k] + " · нет доступа или ошибка загрузки");
  if (data.missing?.length) errors.push("Доступна только часть истории");
  const head = '<p class="dc-muted note">За 30 дней · до 25 последних диалогов и 25 публикаций. Только чтение.</p>' + errors.map((e) => "<p>" + esc(e) + "</p>").join("");
  if (!people) {
    const open = rows.filter((r) => !r.answered);
    return head + '<div class="inbox">' + (open.map(text).join("") || "<p>Среди полученных сообщений нет открытых обращений.</p>") + "</div>";
  }
  const byId = /* @__PURE__ */ new Map();
  for (const row of rows) {
    if (!byId.has(row.id)) byId.set(row.id, []);
    byId.get(row.id).push(row);
  }
  return head + ([...byId.values()].map((items) => {
    const nick = items.find((r) => r.nick)?.nick;
    return `<details><summary>${esc(nick ? "@" + nick : "Без ника")} · ${items.length}</summary>
            <div class="inbox">${items.map(text).join("")}</div></details>`;
  }).join("") || "<p>В полученных данных совпадений нет.</p>");
}
export function bindInstagram({ api, esc, when }, search = null) {
  const area = document.querySelector("[data-ig-area]");
  if (!area) return;
  const body = area.querySelector("[data-ig-body]");
  let data, version = 0;
  const draw = () => {
    if (area.open && data) body.innerHTML = instagramView(data, !!search, esc, when, search?.value.trim().toLowerCase().replace(/^@/, "") || "");
  };
  search?.addEventListener("input", draw);
  area.ontoggle = async () => {
    const current = ++version;
    data = null;
    body.textContent = "";
    if (!area.open) return;
    body.textContent = "Загружаю Instagram…";
    const result = await api("/api/instagram/inbox").catch(() => null);
    if (current !== version || !area.open || !area.isConnected) return;
    data = result || { status: "unavailable" };
    draw();
  };
}
