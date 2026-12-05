/* 主题管理：深色 / 浅色 / 跟随系统，localStorage 记忆 */
(function () {
  const root = document.documentElement;
  const isLauncher = document.body.classList.contains("launcher-body");

  function apply(theme) {
    let resolved = theme;
    if (theme === "system") {
      resolved = window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light" : "dark";
    }
    root.dataset.theme = resolved;
    localStorage.setItem("wb_theme", theme);

    const btn = document.getElementById("theme-toggle");
    if (btn) btn.textContent = resolved === "dark" ? "🌙" : "☀️";
  }

  function init() {
    // 进入页固定深色沉浸式
    if (isLauncher) {
      root.dataset.theme = "dark";
      return;
    }

    const saved = localStorage.getItem("wb_theme") || "dark";
    apply(saved);

    // 顶栏切换按钮
    const btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.addEventListener("click", () => {
        const cur = localStorage.getItem("wb_theme") || "dark";
        apply(cur === "dark" ? "light" : "dark");
      });
    }

    // 设置面板下拉
    const select = document.getElementById("setting-theme");
    if (select) {
      select.value = saved;
      select.addEventListener("change", () => apply(select.value));
    }

    // 跟随系统时的实时切换
    window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => {
      if ((localStorage.getItem("wb_theme") || "dark") === "system") apply("system");
    });
  }

  if (document.readyState !== "loading") init();
  else document.addEventListener("DOMContentLoaded", init);
})();
