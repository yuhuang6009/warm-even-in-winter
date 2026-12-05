/* 项目页：从后端 /api/projects 拉取 JSON，渲染萌系卡片 */

const grid = document.getElementById("project-grid");

// 和纸胶带颜色按卡片轮换
const TAPE_COLORS = ["tape-amber", "tape-pink", "tape-cream"];

function renderCard(p, i) {
  const card = document.createElement("article");
  card.className = `card card-${p.color || "amber"}`;
  card.style.animationDelay = i * 0.12 + "s"; // 依次弹入

  const tags = (p.tags || [])
    .map((t) => `<span class="tag">${t}</span>`)
    .join("");

  card.innerHTML = `
    <div class="washi ${TAPE_COLORS[i % 3]}"></div>
    <div class="card-emoji">${p.emoji || "🌸"}</div>
    <h2 class="card-title">${p.title}</h2>
    <p class="card-subtitle">${p.subtitle || ""}</p>
    <p class="card-desc">${p.description}</p>
    <div class="card-tags">${tags}</div>
    <a class="card-link" href="${p.link}" target="_blank" rel="noopener">
      去看看 →
    </a>
  `;
  return card;
}

async function loadProjects() {
  try {
    const resp = await fetch("/api/projects");
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const projects = await resp.json();

    grid.innerHTML = ""; // 清掉"加载中"
    projects.forEach((p, i) => grid.appendChild(renderCard(p, i)));
  } catch (err) {
    grid.innerHTML = `
      <p class="load-error">
        呜呜，项目数据加载失败了…<br>
        <small>${err.message} —— 检查一下后端是不是启动啦？</small>
      </p>`;
  }
}

loadProjects();
