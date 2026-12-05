/* Token 用量模块：环形进度 + 数字滚动 + 月度目标（可编辑） */
(function () {
  // 会话 ID：一次"进入工作台会话"算一个
  let sessionId = localStorage.getItem("wb_session");
  if (!sessionId) {
    sessionId = "s-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    localStorage.setItem("wb_session", sessionId);
  }

  const C = 2 * Math.PI * 50;          // 圆周长 r=50
  const fg = document.getElementById("ring-fg");
  const pctEl = document.getElementById("usage-pct");
  const sessionEl = document.getElementById("usage-session");
  const totalEl = document.getElementById("usage-total");
  const costEl = document.getElementById("usage-cost");
  const goalEl = document.getElementById("usage-goal");
  const sideTotal = document.getElementById("side-total");
  const modelTag = document.getElementById("usage-model-tag");

  let goal = parseInt(localStorage.getItem("wb_goal"), 10) || 1000000;
  if (goalEl) goalEl.value = goal;

  // SVG 环形渐变定义
  function ensureGradient() {
    const svg = document.querySelector(".ring");
    if (!svg || svg.querySelector("defs")) return;
    const ns = "http://www.w3.org/2000/svg";
    const defs = document.createElementNS(ns, "defs");
    const g = document.createElementNS(ns, "linearGradient");
    g.id = "ring-grad";
    g.setAttribute("x1", "0%"); g.setAttribute("y1", "0%");
    g.setAttribute("x2", "100%"); g.setAttribute("y2", "100%");
    const st1 = document.createElementNS(ns, "stop");
    st1.setAttribute("offset", "0%"); st1.setAttribute("stop-color", "#5B8CFF");
    const st2 = document.createElementNS(ns, "stop");
    st2.setAttribute("offset", "100%"); st2.setAttribute("stop-color", "#9B6BFF");
    g.appendChild(st1); g.appendChild(st2);
    defs.appendChild(g);
    svg.prepend(defs);
  }

  // 数字滚动动画
  function animateNum(el, to) {
    if (!el) return;
    const from = parseInt(el.dataset.v || "0", 10);
    const dur = 800;
    const t0 = performance.now();
    function frame(t) {
      const p = Math.min((t - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * eased).toLocaleString("en-US");
      if (p < 1) requestAnimationFrame(frame);
      else el.dataset.v = String(to);
    }
    requestAnimationFrame(frame);
  }

  async function refresh() {
    ensureGradient();
    try {
      const resp = await fetch("/api/usage");
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const total = data.total || { prompt: 0, completion: 0, cost: 0 };
      const sess = (data.sessions && data.sessions[sessionId]) || { prompt: 0, completion: 0, cost: 0 };

      const totalTokens = (total.prompt || 0) + (total.completion || 0);
      const sessTokens = (sess.prompt || 0) + (sess.completion || 0);
      const cost = (total.cost || 0).toFixed(3);

      // 环形图：累计 tokens vs 月度目标
      const pct = Math.min(totalTokens / goal * 100, 100);
      fg.style.strokeDashoffset = C - (pct / 100) * C;

      const color = pct >= 80 ? "var(--danger)" : pct >= 50 ? "var(--warn)" : "var(--ok)";
      fg.style.stroke = color;
      if (pctEl) {
        pctEl.textContent = Math.round(pct) + "%";
        pctEl.style.color = color;
      }
      animateNum(sessionEl, sessTokens);
      animateNum(totalEl, totalTokens);
      if (costEl) costEl.textContent = "¥" + cost;
      if (sideTotal) sideTotal.textContent = `累计 Token ${totalTokens.toLocaleString("en-US")}`;
    } catch (err) {
      if (pctEl) pctEl.textContent = "--";
    }
  }

  // 目标修改
  function setGoal(v) {
    v = parseInt(v, 10);
    if (isNaN(v) || v <= 0) return;
    goal = v;
    localStorage.setItem("wb_goal", String(goal));
    if (goalEl) goalEl.value = goal;
    refresh();
  }

  if (goalEl) goalEl.addEventListener("change", () => setGoal(goalEl.value));
  const settingGoal = document.getElementById("setting-goal");
  if (settingGoal) {
    settingGoal.value = goal;
    settingGoal.addEventListener("change", () => setGoal(settingGoal.value));
  }

  // 重置会话用量
  async function resetSession() {
    try {
      await fetch("/api/usage/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId }),
      });
      refresh();
    } catch (e) { /* ignore */ }
  }
  const resetBtn = document.getElementById("usage-reset");
  if (resetBtn) resetBtn.addEventListener("click", resetSession);
  const resetBtn2 = document.getElementById("reset-usage");
  if (resetBtn2) resetBtn2.addEventListener("click", resetSession);

  // 账户余额（官方 /user/balance 接口，后端 60s 缓存）
  async function loadBalance() {
    const el = document.getElementById("usage-balance");
    const unit = document.getElementById("balance-unit");
    const side = document.getElementById("side-balance-val");
    if (!el) return;
    try {
      const r = await fetch("/api/balance");
      const d = await r.json();
      if (r.ok && typeof d.total_balance === "number") {
        const text = "¥" + d.total_balance.toFixed(2);
        el.textContent = text;
        if (unit) unit.textContent = d.currency || "CNY";
        el.style.color = d.total_balance < 5 ? "var(--danger)" : "var(--ok)";
        if (side) {
          side.textContent = text;
          side.style.color = d.total_balance < 5 ? "var(--danger)" : "var(--text-2)";
        }
        if (el.parentElement) el.parentElement.title = "账户实时余额（DeepSeek 官方接口），点击刷新";
      } else {
        el.textContent = "—";
        if (unit) unit.textContent = "不可用";
        if (side) side.textContent = "—";
      }
    } catch (e) {
      el.textContent = "—";
      if (unit) unit.textContent = "查询失败";
      if (side) side.textContent = "—";
    }
  }
  const balanceRow = document.getElementById("balance-row");
  if (balanceRow) balanceRow.addEventListener("click", loadBalance);
  const sideBalance = document.getElementById("side-balance");
  if (sideBalance) sideBalance.addEventListener("click", loadBalance);

  // 暴露给聊天模块：回复完成后刷新
  window.refreshUsage = refresh;
  window.wbSessionId = sessionId;

  refresh();
  loadBalance();
})();
