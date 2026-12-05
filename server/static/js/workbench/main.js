/* 工作台通用逻辑：时钟 / 粒子背景 / 导航 / 侧栏 / 悬浮球 / 设置 */
(function () {
  const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

  // ---------- 时钟 ----------
  function tick() {
    const elT = document.querySelector(".clock-time");
    const elD = document.querySelector(".clock-date");
    if (!elT || !elD) return;
    const n = new Date();
    const p = (x) => String(x).padStart(2, "0");
    elT.textContent = `${p(n.getHours())}:${p(n.getMinutes())}:${p(n.getSeconds())}`;
    elD.textContent = `${n.getFullYear()}年${n.getMonth() + 1}月${n.getDate()}日 星期${WEEK[n.getDay()]}`;
  }
  tick();
  setInterval(tick, 1000);

  // ---------- 年份 ----------
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ---------- 背景星尘粒子 ----------
  (function spawnDots() {
    const count = window.innerWidth < 768 ? 16 : 34;
    for (let i = 0; i < count; i++) {
      const d = document.createElement("div");
      const size = Math.random() * 3 + 1;
      d.style.cssText = `position:fixed;z-index:-1;border-radius:50%;pointer-events:none;
        width:${size}px;height:${size}px;background:rgba(120,170,255,${Math.random() * 0.35 + 0.1});
        left:${Math.random() * 100}vw;top:${Math.random() * 100}vh;
        box-shadow:0 0 ${size * 3}px rgba(91,140,255,0.5);
        animation:dot-drift ${8 + Math.random() * 10}s linear infinite;`;
      document.body.appendChild(d);
    }
  })();
  const dotStyle = document.createElement("style");
  dotStyle.textContent = `@keyframes dot-drift{from{transform:translateY(0)}to{transform:translateY(-120px)}}`;
  document.head.appendChild(dotStyle);

  // ---------- 侧边栏导航 ----------
  const navItems = document.querySelectorAll(".nav-item");
  const sidebar = document.getElementById("sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");

  function closeSidebar() {
    if (!sidebar) return;
    sidebar.classList.remove("open");
    if (backdrop) backdrop.classList.remove("show");
  }

  navItems.forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const target = document.getElementById(item.dataset.target);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      closeSidebar();
    });
  });

  // 滚动高亮当前模块
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        navItems.forEach((n) =>
          n.classList.toggle("active", n.dataset.target === en.target.id));
      }
    });
  }, { rootMargin: "-20% 0px -60% 0px" });
  document.querySelectorAll(".panel").forEach((s) => spy.observe(s));

  // 移动端菜单
  const menuBtn = document.getElementById("menu-btn");
  if (menuBtn) menuBtn.addEventListener("click", () => {
    if (sidebar) sidebar.classList.toggle("open");
    if (backdrop) backdrop.classList.toggle("show");
  });
  if (backdrop) backdrop.addEventListener("click", closeSidebar);

  // ---------- 聊天悬浮球 → 滚动到聊天面板 ----------
  const fab = document.getElementById("chat-fab");
  if (fab) {
    fab.addEventListener("click", () => {
      const chat = document.getElementById("panel-chat");
      if (chat) {
        chat.scrollIntoView({ behavior: "smooth", block: "start" });
        fab.classList.add("pulse");
        setTimeout(() => fab.classList.remove("pulse"), 3200);
      }
    });
  }

  // ---------- 重新观看进入页 ----------
  const replay = document.getElementById("replay-btn");
  if (replay) {
    replay.addEventListener("click", () => {
      if (window.PageTransition) {
        window.PageTransition.go("/workbench");
      } else {
        location.href = "/workbench";
      }
    });
  }

  // ---------- 清空本地数据 ----------
  const clearBtn = document.getElementById("clear-data");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      if (confirm("确定清空本地保存的计划与设置吗？（后端用量统计不受影响）")) {
        localStorage.removeItem("wb_plans");
        localStorage.removeItem("wb_city");
        localStorage.removeItem("wb_goal");
        location.reload();
      }
    });
  }
})();
