/* 进入页：全屏视频 + 进入工作台 */
(function () {
  const enterBtn = document.getElementById("enter-btn");
  const video = document.getElementById("bg-video");

  // 视频加载失败时给遮罩兜底（深蓝渐变背景）
  if (video) {
    video.addEventListener("error", () => {
      const overlay = document.querySelector(".launcher-overlay");
      if (overlay) overlay.style.background = "linear-gradient(180deg,#0A0F1F,#070B18)";
    });
  }

  // 点击进入：淡出 + 缩放过渡
  function enter() {
    if (enterBtn.disabled) return;
    enterBtn.disabled = true;
    document.body.classList.add("launcher-out");
    setTimeout(() => {
      location.href = "/workbench/app";
    }, 560);
  }

  if (enterBtn) enterBtn.addEventListener("click", enter);

  // 键盘也可进入
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      if (enterBtn) enterBtn.click();
    }
  });
})();
