/* 共用逻辑：在背景撒一把漂浮的小装饰（星星/爱心/猫爪） */

(function () {
  const ICONS = ["✦", "❀", "♥", "✿", "🐾", "✧", "❁"];
  const COUNT = 14; // 装饰数量，嫌多就改小

  const box = document.createElement("div");
  box.className = "floaties";
  box.setAttribute("aria-hidden", "true"); // 纯装饰，读屏器忽略

  for (let i = 0; i < COUNT; i++) {
    const s = document.createElement("span");
    s.className = "floaty";
    s.textContent = ICONS[Math.floor(Math.random() * ICONS.length)];
    // 随机位置、大小、动画时长和延迟，错开漂浮节奏
    s.style.left = Math.random() * 100 + "vw";
    s.style.top = Math.random() * 100 + "vh";
    s.style.fontSize = 12 + Math.random() * 18 + "px";
    s.style.animationDuration = 6 + Math.random() * 8 + "s";
    s.style.animationDelay = -Math.random() * 10 + "s";
    box.appendChild(s);
  }

  document.body.appendChild(box);
})();
