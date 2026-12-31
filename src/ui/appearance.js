const root = document.documentElement;
const byId = (id) => document.getElementById(id);
const design = byId("design");
const themeKey = () => root.dataset.design === "graphite" ? "os-theme-graphite" : "os-theme";
function applyTheme(theme) {
  root.dataset.theme = theme;
  const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
  if (bg) byId("theme-color")?.setAttribute("content", bg);
}
function restore() {
  const graphite = localStorage.getItem("os-design") === "graphite";
  root.dataset.design = graphite ? "graphite" : "classic";
  if (design) design.value = root.dataset.design;
  const dark = graphite || matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(localStorage.getItem(themeKey()) || (dark ? "dark" : "light"));
}
function toggleTheme() {
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem(themeKey(), theme);
  applyTheme(theme);
}
restore();
design?.addEventListener("change", () => {
  localStorage.setItem("os-design", design.value);
  restore();
});
byId("theme")?.addEventListener("click", toggleTheme);
byId("theme-m")?.addEventListener("click", toggleTheme);
window.addEventListener("storage", (event) => {
  if (!event.key || event.key === "os-design" || event.key === themeKey()) restore();
});
