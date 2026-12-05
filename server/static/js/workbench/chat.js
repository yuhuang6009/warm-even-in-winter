/* WorkMate 聊天模块：SSE 流式输出 + 上下文感知（天气/计划） */
(function () {
  const messagesEl = document.getElementById("messages");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const sendBtn = document.getElementById("send-btn");
  const modelSelect = document.getElementById("model-select");
  const ctxToggle = document.getElementById("ctx-toggle");

  const history = [];   // 会话消息 {role, content}

  function escapeHTML(s) {
    return s.replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }

  function scrollBottom() {
    if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function addUserMsg(text) {
    const row = document.createElement("div");
    row.className = "msg-row user";
    row.innerHTML = `<div class="user-bubble"><p>${escapeHTML(text)}</p></div>`;
    messagesEl.appendChild(row);
    scrollBottom();
  }

  function addThinking() {
    const row = document.createElement("div");
    row.className = "msg-row assistant";
    row.innerHTML = `
      <div class="vn-box typing">
        <div class="vn-name">WorkMate ⚡</div>
        <span></span><span></span><span></span>
      </div>`;
    messagesEl.appendChild(row);
    scrollBottom();
    return row;
  }

  // 把"思考中"行升级为正式输出行
  function upgradeRow(row) {
    const box = row.querySelector(".vn-box");
    box.classList.remove("typing");
    box.innerHTML = `<div class="vn-name">WorkMate ⚡</div><p class="vn-text"></p>`;
    return box.querySelector(".vn-text");
  }

  // 组装今日上下文（天气 + 计划），WorkMate 可感知
  async function buildContext() {
    if (!ctxToggle || !ctxToggle.checked) return "";
    let ctx = "";

    try {
      const city = localStorage.getItem("wb_city") || "长沙";
      const w = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
      if (w.ok) {
        const j = await w.json();
        const days = (j.daily || []).slice(0, 3)
          .map((d) => `${d.date.slice(5)} ${d.textDay} ${d.tempMin}-${d.tempMax}°`)
          .join("；");
        ctx += `【天气】${j.city}：${j.now.text}，${j.now.temp}°C（体感${j.now.feelsLike}°C），湿度${j.now.humidity}%，风${j.now.windDir}${j.now.windScale}级。未来三天：${days}。\n`;
      }
    } catch (e) { /* 天气失败不影响对话 */ }

    try {
      const r = await fetch("/api/balance");
      if (r.ok) {
        const b = await r.json();
        const status = b.is_available ? "充足" : "余额不足";
        ctx += `【账户余额】${b.currency} ${Number(b.total_balance || 0).toFixed(2)} 元，可用状态：${status}。\n`;
      }
    } catch (e) { /* 余额失败不影响对话 */ }

    try {
      const today = new Date().toISOString().slice(0, 10);
      const all = JSON.parse(localStorage.getItem("wb_plans") || "{}");
      const plans = all[today] || [];
      if (plans.length) {
        const done = plans.filter((p) => p.done).map((p) => p.text);
        const active = plans.filter((p) => !p.done).map((p) => p.text);
        ctx += `【今日计划】共 ${plans.length} 项：已完成 ${done.length} 项${done.length ? "（" + done.join("、") + "）" : ""}；待完成 ${active.length ? active.join("、") : "无"}。\n`;
      }
    } catch (e) { /* ignore */ }

    return ctx;
  }

  async function send(raw) {
    const text = raw.trim();
    if (!text || !sendBtn || sendBtn.disabled) return;
    if (input) input.value = "";
    sendBtn.disabled = true;

    addUserMsg(text);
    history.push({ role: "user", content: text });

    const thinkingRow = addThinking();
    const contentEl = upgradeRow(thinkingRow);

    let full = "";
    try {
      const context = await buildContext();
      const resp = await fetch("/api/chat/workmate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history,
          model: modelSelect ? modelSelect.value : "deepseek-chat",
          session_id: window.wbSessionId || "default",
          context,
        }),
      });

      if (!resp.ok || !resp.body) throw new Error(`HTTP ${resp.status}`);

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let usageGot = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });

        let idx;
        while ((idx = buf.indexOf("\n\n")) !== -1) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          for (const line of chunk.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;
            try {
              const obj = JSON.parse(payload);
              if (obj.error) {
                full = "啊哦，出问题了：" + obj.error;
                contentEl.textContent = full;
              } else if (obj.content) {
                full += obj.content;
                contentEl.textContent = full;
                scrollBottom();
              } else if (obj.usage && !usageGot) {
                usageGot = true;
                if (window.refreshUsage) window.refreshUsage();
              }
            } catch (e) { /* 忽略不完整 JSON */ }
          }
        }
      }
    } catch (err) {
      full = "连接失败：" + err.message;
      contentEl.textContent = full;
    } finally {
      if (full) history.push({ role: "assistant", content: full });
      sendBtn.disabled = false;
      if (input) input.focus();
      scrollBottom();
    }
  }

  // 表单提交
  if (form) form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (input) send(input.value);
  });

  // 快捷指令 → 直接发送
  document.querySelectorAll(".quick-chip[data-prompt]").forEach((chip) => {
    chip.addEventListener("click", () => send(chip.dataset.prompt));
  });

  // 模型切换同步到用量卡片标签
  if (modelSelect) {
    modelSelect.addEventListener("change", () => {
      const tag = document.getElementById("usage-model-tag");
      if (tag) tag.textContent = modelSelect.value;
    });
  }
})();
