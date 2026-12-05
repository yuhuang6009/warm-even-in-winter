/* 聊天页：Galgame 风格对话逻辑 */

const messagesEl = document.getElementById("messages");
const form = document.getElementById("chat-form");
const input = document.getElementById("chat-input");
const sendBtn = document.getElementById("send-btn");

// 完整对话记录（发给后端，让 AI 记得上下文）
const history = [];

// 开场白（本地写死，不消耗 API 额度）
const GREETING =
  "こんにちは！我是小暖，这个小站的看板娘🌸 " +
  "想聊聊网站上的项目、AI 学习，还是随便唠唠嗑？都可以哦～";

/** 往对话区加一条消息 */
function addMessage(role, text) {
  const row = document.createElement("div");
  row.className = `msg-row ${role}`;

  if (role === "assistant") {
    // AI 消息：Galgame 对话框 + 名牌
    row.innerHTML = `
      <div class="vn-box">
        <div class="vn-name">小暖 🌸</div>
        <p class="vn-text"></p>
      </div>`;
    row.querySelector(".vn-text").textContent = text;
  } else {
    // 用户消息：右侧圆气泡
    row.innerHTML = `<div class="user-bubble"><p></p></div>`;
    row.querySelector("p").textContent = text;
  }

  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight; // 滚到底部
  return row;
}

/** "对方正在输入…"三点动画 */
function showTyping() {
  const row = document.createElement("div");
  row.className = "msg-row assistant";
  row.id = "typing-row";
  row.innerHTML = `
    <div class="vn-box">
      <div class="vn-name">小暖 🌸</div>
      <p class="vn-text typing"><span></span><span></span><span></span></p>
    </div>`;
  messagesEl.appendChild(row);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function hideTyping() {
  document.getElementById("typing-row")?.remove();
}

/** 发送消息 */
async function send(text) {
  addMessage("user", text);
  history.push({ role: "user", content: text });

  sendBtn.disabled = true;
  input.disabled = true;
  showTyping();

  try {
    const resp = await fetch("/api/chat/xiaonuan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history }),
    });

    const data = await resp.json();
    hideTyping();

    if (!resp.ok) {
      // 后端返回的错误（Key 没配、模型 ID 错了、超时等）
      addMessage("assistant", `呜呜，出错了：${data.detail || "未知错误"} 💦`);
      return;
    }

    addMessage("assistant", data.reply);
    history.push({ role: "assistant", content: data.reply });
  } catch (err) {
    hideTyping();
    addMessage("assistant", "网络好像断掉了…检查一下后端服务是不是还开着？💦");
  } finally {
    sendBtn.disabled = false;
    input.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  send(text);
});

// 页面加载后，小暖先打招呼
addMessage("assistant", GREETING);
history.push({ role: "assistant", content: GREETING });
input.focus();
