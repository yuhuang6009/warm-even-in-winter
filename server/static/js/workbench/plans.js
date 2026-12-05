/* 每日计划模块：localStorage 按日期持久化 */
(function () {
  const KEY = "wb_plans";
  const today = new Date().toISOString().slice(0, 10);
  let plans = load();

  const activeList = document.getElementById("plan-active");
  const doneList = document.getElementById("plan-done");
  const input = document.getElementById("plan-input");
  const addBtn = document.getElementById("plan-add");
  const fill = document.getElementById("plans-fill");
  const countEl = document.getElementById("plans-count");
  const emptyEl = document.getElementById("plan-empty");
  const dateEl = document.getElementById("plans-date");

  function load() {
    try {
      const all = JSON.parse(localStorage.getItem(KEY) || "{}");
      return (all[today] || []).map((p) => ({
        id: p.id || String(Date.now() + Math.random()),
        text: p.text,
        done: !!p.done,
        ts: p.ts || Date.now(),
      }));
    } catch (e) {
      return [];
    }
  }

  function save() {
    try {
      const all = JSON.parse(localStorage.getItem(KEY) || "{}");
      all[today] = plans;
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch (e) { /* ignore */ }
  }

  function escapeHTML(s) {
    return s.replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }

  function itemHTML(p) {
    return `
      <li class="plan-item ${p.done ? "done" : ""}" data-id="${p.id}">
        <button class="plan-check" data-act="toggle">${p.done ? "✓" : ""}</button>
        <span class="plan-text" title="双击编辑">${escapeHTML(p.text)}</span>
        <button class="plan-del" data-act="del" title="删除">✕</button>
      </li>`;
  }

  function render() {
    const active = plans.filter((p) => !p.done).sort((a, b) => b.ts - a.ts);
    const done = plans.filter((p) => p.done).sort((a, b) => b.ts - a.ts);

    if (activeList) activeList.innerHTML = active.map(itemHTML).join("");
    if (doneList) doneList.innerHTML = done.map(itemHTML).join("");

    if (emptyEl) emptyEl.style.display = plans.length === 0 ? "block" : "none";

    const pct = plans.length ? (done.length / plans.length) * 100 : 0;
    if (fill) fill.style.width = pct + "%";
    if (countEl) countEl.textContent = `${done.length} / ${plans.length}`;
    if (dateEl) dateEl.textContent = `${today.slice(5).replace("-", "/")} 的清单`;

    bindEvents();
  }

  function bindEvents() {
    document.querySelectorAll(".plan-check").forEach((btn) => {
      btn.addEventListener("click", () => toggle(btn.closest(".plan-item").dataset.id));
    });
    document.querySelectorAll(".plan-del").forEach((btn) => {
      btn.addEventListener("click", () => remove(btn.closest(".plan-item").dataset.id));
    });
    document.querySelectorAll(".plan-text").forEach((el) => {
      el.addEventListener("dblclick", () => edit(el.closest(".plan-item").dataset.id, el));
    });
  }

  function add() {
    const text = input.value.trim();
    if (!text) return;
    plans.push({ id: "p" + Date.now(), text, done: false, ts: Date.now() });
    input.value = "";
    save();
    render();
  }

  function toggle(id) {
    const p = plans.find((x) => x.id === id);
    if (!p) return;
    p.done = !p.done;
    p.ts = Date.now();
    save();
    render();
  }

  function remove(id) {
    const item = document.querySelector(`.plan-item[data-id="${id}"]`);
    if (item) {
      item.classList.add("removing");
      setTimeout(() => {
        plans = plans.filter((x) => x.id !== id);
        save();
        render();
      }, 280);
    } else {
      plans = plans.filter((x) => x.id !== id);
      save();
      render();
    }
  }

  function edit(id, el) {
    const p = plans.find((x) => x.id === id);
    if (!p) return;
    const box = document.createElement("input");
    box.className = "plan-input";
    box.value = p.text;
    box.maxLength = 120;
    el.replaceWith(box);
    box.focus();
    box.select();

    let closed = false;
    const commit = () => {
      if (closed) return;
      closed = true;
      const v = box.value.trim();
      if (v) { p.text = v; save(); }
      render();
    };
    box.addEventListener("blur", commit);
    box.addEventListener("keydown", (e) => {
      if (e.key === "Enter") commit();
      if (e.key === "Escape") { closed = true; render(); }
    });
  }

  if (addBtn) addBtn.addEventListener("click", add);
  if (input) {
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") add(); });
  }

  render();
})();
