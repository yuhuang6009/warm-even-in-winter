/* ============================================================
   新首页逻辑：
   1) 场景切换（城市夜色 / 深林秘境）→ 切换视频 + 全局暖色皮肤
   2) 顶部导航汉堡菜单（移动端）
   3) 数据条：项目数从 /api/projects 拉取
   ============================================================ */

(function () {
  "use strict";

  /* ---------- 1. 场景切换 ---------- */
  const switcher = document.getElementById("video-switcher");
  const layers = Array.from(document.querySelectorAll(".video-layer"));
  const btns = Array.from(document.querySelectorAll(".vs-btn"));

  function applyScene(scene, persist) {
    if (scene !== "city" && scene !== "deep") scene = "city";
    // 视频层
    layers.forEach((v) => {
      const on = v.dataset.scene === scene;
      v.classList.toggle("active", on);
      if (on && v.readyState === 0 && v.dataset.src) v.src = v.dataset.src;
    });
    // 按钮
    btns.forEach((b) => b.classList.toggle("active", b.dataset.scene === scene));
    // 全局换肤（body[data-scene] 控制导航/首页配色变量）
    document.body.dataset.scene = scene;
    if (persist !== false) {
      try { sessionStorage.setItem("wb_scene", scene); } catch (_) {}
    }
  }

  btns.forEach((btn) =>
    btn.addEventListener("click", () => applyScene(btn.dataset.scene))
  );

  // 恢复上次选择
  try {
    const saved = sessionStorage.getItem("wb_scene");
    if (saved) applyScene(saved, false);
  } catch (_) {}

  // 在深林场景下，给第二段视频补一个备用源（离线时可切换到第一段视频画面）
  const deepVideo = document.getElementById("video-deep");
  if (deepVideo) {
    deepVideo.dataset.src = deepVideo.querySelector("source").src;
    deepVideo.addEventListener("error", () => applyScene("city"));
  }

  /* ---------- 2. 移动端汉堡菜单 ---------- */
  const burger = document.getElementById("topnav-burger");
  const links = document.getElementById("topnav-links");
  if (burger && links) {
    burger.addEventListener("click", (e) => {
      e.stopPropagation();
      links.classList.toggle("open");
    });
    // 点击链接后收起
    links.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", () => links.classList.remove("open"))
    );
    document.addEventListener("click", (e) => {
      if (!links.contains(e.target)) links.classList.remove("open");
    });
  }

  /* ---------- 3. 数据条：项目数 ---------- */
  const statProjects = document.getElementById("stat-projects");
  if (statProjects) {
    fetch("/api/projects")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((list) => {
        const n = Array.isArray(list) ? list.length : 0;
        if (n > 0) statProjects.textContent = n;
      })
      .catch(() => { /* 静默失败，保留默认值 */ });
  }
})();
