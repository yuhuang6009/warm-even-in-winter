/* 天气模块：和风天气（后端代理）+ 骨架屏 + 城市切换 */
(function () {
  const ICONS = {
    "100": "☀️", "101": "⛅", "102": "⛅", "103": "⛅", "104": "☁️",
    "150": "🌙", "151": "⛅",
    "300": "🌦️", "301": "⛈️", "302": "⛈️", "303": "⛈️", "304": "🌨️",
    "305": "🌧️", "306": "🌧️", "307": "🌧️", "308": "🌀", "309": "🌦️",
    "310": "🌊", "311": "🌊", "312": "🌀", "313": "❄️",
    "314": "🌧️", "315": "🌧️", "316": "🌊", "317": "🌊", "318": "🌀", "399": "🌧️",
    "400": "🌨️", "401": "❄️", "402": "❄️", "403": "❄️", "404": "🌨️",
    "405": "🌨️", "406": "🌨️", "407": "🌨️", "408": "❄️", "409": "❄️",
    "410": "❄️", "499": "❄️",
    "500": "🌫️", "501": "🌫️", "502": "😷", "503": "🌪️", "504": "🌪️",
    "507": "🌪️", "508": "🌪️", "509": "🌫️", "510": "🌫️", "511": "😷",
    "512": "😷", "513": "😷", "514": "🌫️", "515": "🌫️",
    "900": "🥵", "901": "🥶", "999": "🌡️",
  };
  const icon = (code) => ICONS[code] || "🌡️";

  const sideBox = document.getElementById("side-weather");
  const bodyEl = document.getElementById("weather-body");
  const cityEl = document.getElementById("city-name");
  const cityEdit = document.getElementById("city-edit");

  let currentCity = localStorage.getItem("wb_city") || "";

  async function load(city) {
    if (!city) city = currentCity || "长沙";
    currentCity = city;
    localStorage.setItem("wb_city", city);
    if (cityEl) cityEl.textContent = city;

    // 骨架屏
    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="skeleton" style="height:56px;width:200px;margin-bottom:16px"></div>
        <div class="skeleton" style="height:64px"></div>
        <div class="skeleton" style="height:60px;margin-top:12px"></div>`;
    }
    if (sideBox) {
      sideBox.innerHTML = `<div class="sw-loading">正在获取 ${city} 天气…</div>`;
    }

    try {
      const resp = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => null);
        throw new Error(errJson && errJson.detail ? errJson.detail : `HTTP ${resp.status}`);
      }
      const data = await resp.json();
      render(data);
    } catch (err) {
      if (bodyEl) {
        bodyEl.innerHTML = `<div class="weather-error">
          呜呜，天气获取失败…<br><small>${err.message}</small></div>`;
      }
      if (sideBox) sideBox.innerHTML = `<div class="sw-loading">天气暂不可用</div>`;
    }
  }

  function render(d) {
    if (cityEl) cityEl.textContent = d.city;

    // 侧栏迷你天气
    if (sideBox) {
      sideBox.innerHTML = `
        <div class="sw-city"><span>${d.city}</span><span class="mono" style="font-size:11px;color:var(--text-3)">实时</span></div>
        <div class="sw-main">
          <span style="font-size:26px">${icon(d.now.icon)}</span>
          <span class="sw-temp">${d.now.temp}°</span>
        </div>
        <div class="sw-text">${d.now.text} · 体感 ${d.now.feelsLike}°</div>`;
    }

    if (!bodyEl) return;

    // 主卡片：未来 3 天
    const days = (d.daily || []).slice(0, 3).map((dd) => {
      const date = new Date(dd.date + "T00:00:00");
      const w = ["日", "一", "二", "三", "四", "五", "六"][date.getDay()];
      return `
        <div class="day-chip">
          <div class="dc-date">${date.getMonth() + 1}/${date.getDate()} 周${w}</div>
          <div class="dc-emoji">${icon(dd.iconDay)}</div>
          <div class="dc-temp"><span class="hi">${dd.tempMax}°</span><span class="lo">${dd.tempMin}°</span></div>
        </div>`;
    }).join("");

    bodyEl.innerHTML = `
      <div class="weather-main">
        <span class="weather-emoji">${icon(d.now.icon)}</span>
        <div>
          <div class="weather-temp">${d.now.temp}<sup>°C</sup></div>
          <div class="weather-text">${d.now.text}${d.updated ? " · 更新于 " + d.updated.slice(11, 16) : ""}</div>
        </div>
      </div>
      <div class="weather-detail">
        <div class="wd-item">体感 <b>${d.now.feelsLike}°</b></div>
        <div class="wd-item">湿度 <b>${d.now.humidity}%</b></div>
        <div class="wd-item">风向 <b>${d.now.windDir} ${d.now.windScale}级</b></div>
        <div class="wd-item">气压 <b>${d.now.pressure} hPa</b></div>
      </div>
      <div class="weather-days">${days}</div>`;
  }

  // 城市切换（点击城市名）
  if (cityEdit) {
    cityEdit.addEventListener("click", () => {
      const name = window.prompt("切换城市（输入城市名，如：北京 / 上海 / 广州）：", currentCity || "长沙");
      if (name && name.trim()) load(name.trim());
    });
  }

  // 设置面板的默认城市联动
  const settingCity = document.getElementById("setting-city");
  if (settingCity) {
    settingCity.value = currentCity || "长沙";
    settingCity.addEventListener("change", () => {
      if (settingCity.value.trim()) load(settingCity.value.trim());
    });
  }

  load();
})();
