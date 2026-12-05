/* ============================================================
   全站统一页面转场（配合 style.css 里的 #pg-transition 遮罩）
   - 页面加载：遮罩淡出 → 内容淡入
   - 点击站内链接：遮罩淡入 → 再跳转（目标页自动淡入）
   约定：
   - 页面里需要放 <div id="pg-transition"></div>（样式见 style.css）
   - 链接不想走转场时加 data-no-transition
   ============================================================ */
(function () {
  const DURATION = 420;

  const overlay = document.getElementById("pg-transition");
  if (!overlay) return;

  // 1) 页面进入：让遮罩淡出，内容淡入
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      overlay.classList.add("pg-inactive");
    });
  });

  let leaving = false;

  // 2) 拦截站内链接点击：先淡入遮罩，再跳转
  document.addEventListener("click", function (e) {
    if (leaving) return;
    const link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!link) return;
    if (link.hasAttribute("data-no-transition")) return;
    if (link.target === "_blank") return;
    const href = link.getAttribute("href");
    if (!href) return;

    // 页内锚点 / 特殊协议 / 外链 → 不拦截
    if (href.charAt(0) === "#") return;
    if (/^(mailto:|tel:|javascript:|data:)/i.test(href)) return;
    if (/^https?:\/\//i.test(href) && href.indexOf(window.location.origin) !== 0) return;

    leaving = true;
    e.preventDefault();
    overlay.classList.remove("pg-inactive");
    setTimeout(function () {
      window.location.href = href;
    }, DURATION);
  });

  // 3) 浏览器 bfcache 后退/前进时，确保遮罩不会残留遮挡（否则返回时黑屏）
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    // 解除“离开中”锁定：否则从 bfcache 返回后，点击导航链接会一直无响应
    leaving = false;
    // 隐藏遮罩并强制重排，确保恢复瞬间过渡动画正常执行，杜绝黑屏残留
    overlay.classList.add("pg-inactive");
    void overlay.offsetWidth;
  });

  // 4) 暴露给其它脚本：编程式跳转也能带上转场（如工作台“重新观看进入页”）
  window.PageTransition = {
    go: function (href) {
      if (leaving) return;
      leaving = true;
      overlay.classList.remove("pg-inactive");
      setTimeout(function () {
        window.location.href = href;
      }, DURATION);
    },
  };
})();
