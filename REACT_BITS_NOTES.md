# React Bits 组件移植笔记（WarpText + DriftWall）

> 网站：lumora（React 18 + Vite + Tailwind CSS 3）
> 组件来源：https://www.reactbits.dev/（免费提示词 / Copy & Paste 代码）
> 本文件记录 WarpText / DriftWall 的移植过程与踩坑，供后续移植其他组件时参考。

## 一、WarpText 是什么

文字渲染为 WebGL 纹理 → fbm 噪声流动弯曲 + 指针透镜放大 + 波纹涟漪 + RGB 玻璃色差折射。

- 依赖：OGL（轻量 WebGL 库），本地 `src/vendor/ogl`（ESM 源码，未走 npm）
- 本站以**原生 ESM + data 属性**方式集成（`data-warp-text`），而不是 React 组件形式
  - 原因：WarpText 要清空元素文本、注入 canvas、直接操作 class，React 重渲染会与它冲突（见坑3）
  - 所以让 React 只管挂载，动效层完全独立自管理

## 二、当前架构（如何工作的）

- `src/warp-text.js`：原生 ESM 模块，`document.querySelectorAll('[data-warp-text]')` 自动初始化
- 元素用法：
  ```html
  <h1 data-warp-text data-text="第一行&#10;第二行">fallback 文本</h1>
  ```
- `App.tsx` 动态加载：`import('./warp-text.js')`（副作用式，模块自己扫描初始化）
- 场景换肤联动：`MutationObserver` 监听 `body[data-scene]` → 调 `window.warpText.refreshColors()`
- 全局 API：`window.warpText.{ setTextFor, refreshColors, getInstances }`

## 三、踩坑清单（按重要性排序）

### 坑3（最严重）：React 重渲染覆盖 className，抹掉 warp-text 类 → 布局错位
- **现象**：切到 Deep Woods（`darkMode=true`）后，h1/描述的 rect 变成 `[x, y, 0, 0]`，订阅表单、场景切换器全部上移挤成一团
- **根因**：
  1. WarpText 清空文本后靠 `.warp-text` 类的 `min-height` 撑高（见坑1）
  2. `warp-text` 类是 WarpText 用 `el.classList.add('warp-text')` 直接加到 DOM 的
  3. React 重渲染时用**它自己记录的 className 整体覆盖真实 DOM 的 className**
     （`el.className = newString`），把 `warp-text` 抹掉了
  4. 类没了 → 撑高 CSS 失效 → 元素塌陷为 0x0
- **定位方法**：Playwright 打印切换前后元素的 `className + offsetHeight + rect`，
  对比发现 `warp-text` 类消失
- **修复**：WarpText 内加 MutationObserver 守护类，被抹掉就立即补回
  （MutationObserver 在浏览器绘制前的微任务阶段执行，**无闪烁**）：
  ```js
  this._classGuard = new MutationObserver(() => {
    if (!el.classList.contains('warp-text')) el.classList.add('warp-text')
  })
  this._classGuard.observe(el, { attributes: true, attributeFilter: ['class'] })
  // destroy() 时记得 this._classGuard?.disconnect()
  ```
- **通用教训**：**任何直接操作宿主元素 class / style / children 的动效组件，
  放进 React 都会被 React 的 reconciliation 覆盖**。防御手段（从推荐到兜底）：
  a) 用 MutationObserver 守护自己的 class；
  b) 用 inline style（React 只 diff 自己管理的 style 键，不会删别人的键）；
  c) 干脆原生 ESM + data 属性初始化，React 只负责挂载（本站采用，最省心）。

### 坑1：元素文本被清空后塌陷为 0x0
- **现象**：WarpText 接管时 `el.textContent = ''`，flex 布局下 h1/p 高度塌陷
- **修复**：`src/index.css` 撑高规则：
  ```css
  .warp-text { position: relative; display: block; width: 100%; min-height: 2.82em; }
  .hero-desc.warp-text { min-height: 8.5em; }
  ```
- **换算**（写死这个数字前先算清楚）：
  - h1：两行文字 2 × 行高1.1em = 2.2em，÷ 纹理最大占比 0.78 ≈ 2.82em
  - 描述：4 行 × 行高1.625 = 6.5em，÷ 0.78 ≈ 8.3em，取 8.5em 保证 16px 原字号
- **要点**：min-height 用 **em**（基于元素自身字号），正好跟随 Tailwind
  响应式字号类（`text-4xl sm:text-5xl md:text-7xl lg:text-[5.5rem]`），天然适配各级断点。

### 坑4：refreshColors 取到过渡中间色
- **现象**：切 Deep Woods 后纹理颜色 `rgb(29,49,69)` 与 computedColor `rgb(24,44,65)` 不一致（偏浅）
- **根因**：`transition-colors duration-700`，而 refreshColors 在 600ms 时执行，读到过渡中间色
- **修复**：延迟改为 **800ms**（等 700ms 过渡彻底完成后刷新）。

### 坑9：别把不该套效果的统计条/普通文字也加上 data-warp-text
- **现象**：底部 stats 行（"4 Open Source Projects …"）也加了 data-warp-text，文字和布局全乱
- **修复**：移除，WarpText 只用于 h1 和 hero 描述两个元素。

### 坑5：文本宽度溢出容器
- 长英文句子（描述）可能超宽 → `wrapLine` 按单词自动换行；
  `maxWidth = width × 0.86`，`fit = min(1, maxWidth/最宽行, maxHeight/总行高)`，必要时整体缩放字号。

### 坑6：字体加载时机
- 必须在光栅化前 `await document.fonts.ready`，否则用 fallback 字体生成纹理，字体会「变」。

### 坑7：行高单位换算
- 相对行高（`1.1` / `1.1em`）是相对字号的值，要乘 fontSizePx 换算成 px；
  判断 `computed.lineHeight` 是否以 `px` 结尾，非 px 则换算。

### 坑2：撑高 CSS 依赖字号语义
- 见坑1，em 单位 + 响应式字号类 = 每个断点高度自动正确；不要写死 px。

### 坑8：WebGL 上下文丢失
- 监听 `webglcontextlost` → 暂停 RAF；`destroy()` 时 `loseContext()` 释放 GPU 资源。

### 坑10：本地 OGL 依赖
- npm 上的 ogl 与 ESM/Vite 结合有版本兼容风险 → 直接把 OGL ESM 源码放进
  `src/vendor/ogl`，用相对路径导入（`import { Renderer, ... } from './vendor/ogl/src/index.js'`）。
- 注意体积：OGL 带 GLTF 等大量未用模块，后续可做 tree-shake / 按需裁剪。

### 坑11：初始化时机竞态
- 模块在 `DOMContentLoaded` 或立即执行 `initAll()`；App.tsx 用动态 import 保证 DOM 已就绪。
- `ResizeObserver` 监听容器尺寸 → 响应式字号 / 换肤时自动重光栅化。

## 四、验证方法论（很重要）

- 用 **Playwright（channel: 'msedge'）headless 诊断脚本**直接读 DOM：
  - 元素 `rect / offsetHeight / className / canvas 尺寸 / 纹理 ink（canvas 像素 alpha 统计）`
  - 对比**切换场景前后**所有元素 rect，任何变化即布局漂移
- **桌面 + 移动端双视口**验证（1440×900 / 375×812）
- 脚本位于 `workstation/ai-workbench/`：
  - `diag-dom.js` 单页 DOM 快照
  - `repro-deepwoods.js` 复现 Deep Woods 切换的布局/颜色问题
  - `verify-warp.js` WarpText 接管状态检查
  - `verify-scenes.js` 全场景 × 双视口布局稳定性回归
- 本地静态服务器：`http://127.0.0.1:8000`（或 vite dev / preview）
- **后台标签页陷阱（2026-10-31 实测）**：CDP 新建的后台 tab 中 `document.visibilityState === 'hidden'`，CSS transition 的 `currentTime` 停在 0、rAF 也不跑；直接读 computed style 会把悬停抬起误判成「没生效」。验证动效要用可见的 headless Chrome（独立临时 profile + remote debugging），或对 `getAnimations()` 调 `finish()` 后再读。

## 五、DriftWall 移植要点（2026-10-31）

- 来源：React Bits Drift Wall（<https://www.reactbits.dev/components/drift-wall>），许可证 **MIT + Commons Clause**。原始 JS/CSS、官方用法、Copy for AI 提示词、LICENSE、预览图和中文说明都在 `../react-bits/drift-wall/`。
- 本站版本：`src/components/DriftWall.tsx` + `DriftWall.css`，无额外依赖；`items` 改为必填，新增 `overlayOpacity`（默认 0.42）控制蒙层浓度。
- 使用位置：独立全屏页 `#/photos`（`src/pages/Photos.tsx` + `photos.css`），控制台侧边栏「照片墙」只负责导航；不再在控制台内嵌。
- 数据来源：`usePhotos()` 请求 `/api/photos`，`buildWallItems()` 按 `rounds` 展开并在每轮错开一位；默认 5 张种子 × 3 轮。API 失败回退 5 张内置图；API 成功但为空显示空状态，不回退。
- 根节点 `height: 100%`，父容器必须有明确高度；照片墙页用 `.photos-stage` 的 `flex:1 + min-height:0` 撑满视口剩余高度，否则整面墙塌成 0。
- 列方向交替、悬停列减速、指针视差、`prefers-reduced-motion` 停止漂移都是组件内置逻辑；`pauseOnHover` 才是暂停整面墙，本站使用默认 `false`。
- 响应式不是 CSS 媒体查询：`columns` / `tileWidth` 是 JS 数值，`Photos.tsx` 按视口给出 6 / 5 / 4 / 3 列与 200 / 190 / 150 / 108 px，`gap` 16 / 10。
- TS 注意：`@types/react` 没有 `data-${string}` 索引签名，`data-tile-id` / `data-col` 要直接写在 JSX 元素上，不能塞进公共 props 对象。
- 本地验证：1440×900 / 1280×800 / 820×1180 / 375×812 → 6 / 5 / 4 / 3 列；控制台与照片墙互相导航正常；悬停列位移为 0、其他列继续漂移；悬停图 `opacity 1 + translateZ(52px)`、蒙层 0；`prefers-reduced-motion` 下所有列位移为 0。
- **测试计数陷阱**：组件按容器高度克隆列内容（`copies = max(2, ceil(height * 1.6 / copyHeight) + 1)`），所以 DOM 图块数远大于 `items.length`，且随视口高度变化。`data-tile-id` 是 `${col}-${copyIndex}-${itemIndex}`，每个克隆节点都不同；断言时按 `col + itemIndex` 去重（或统计唯一图片来源），不要直接数 `data-tile-id` 或固定节点数。设置页的「N 张 × R 轮 = M 个图块」指的是 `items.length`，不是 DOM 节点数。

## 六、React Bits MCP（2026-11-01）

- React Bits 没有独立 MCP，官方推荐 **shadcn MCP + React Bits registry**：
  - 项目 `components.json` 增加 `"registries": {"@react-bits": "https://reactbits.dev/r/{name}.json"}`（`package.json` 里也有一份，CLI 读取）。
  - 全局安装：`claude mcp add --scope user shadcn ...`，重启 Claude Code 后生效。
- MCP 只提供**结构化检索 / 查看源码 / 示例 / 安装命令**，不会替你写文件；真正落盘仍执行 `npx shadcn@latest add @react-bits/<Item>`。
- 例：`search_items_in_registries` 查 `drift` 返回 288 条，含 `DriftWall-TS-CSS` / `DriftWall-JS-CSS` / `DriftWall-TS-TW`。
- **不要直接 add 官方 DriftWall**：目标就是 `src/components/DriftWall.tsx` / `.css`，会覆盖本站已改造的动态版本。需要参考新版时先 `view_items_in_registries` / `get_item_examples_from_registries` 读源码，再手工合并。
- 工作目录陷阱：shadcn MCP 用**进程 cwd** 找 `components.json`；`shadcn mcp --cwd <path>` 实测不生效（返回空 registry 列表）。当前用 `~/.claude/mcp/shadcn-mcp.cjs` 包装器，通过环境变量 `SHADCN_MCP_CWD` 指向 lumora 后再启动 MCP。
- 与“去网站复制”的区别：代码同源；MCP 多了可搜索目录、依赖/版本元数据、示例和准确安装命令，省掉页面导航和手工复制，但集成、主题适配、交互改造仍要自己做。

## 七、下次从 React Bits 移植新组件 Checklist

1. **拿全材料**：组件代码（Copy & Paste）+ 它要求的依赖（framer-motion、tw-animate-css、
   lucide 图标等）——只给组件代码不够，配套 CSS/依赖漏了必炸
2. **核对技术栈**：React 18 + Vite + Tailwind 3 与 React Bits 完全兼容，可直用
3. 组件文件放 `src/components/`（或对应目录）
4. **配套 CSS 别漏**：React Bits 很多组件要 `tw-animate-css` 或在 `index.css`
   手动补 @keyframes（如菜单入场动画）
5. 图标用 lucide-react（本站已装）
6. **直接操作 DOM 的组件**（WarpText / Spotlight / GlareCard / Tilt 等）：
   默认会用 React 包一层，注意 class/style 被覆盖问题，参照坑3 的防御手段
7. 大依赖库（OGL / three / GSAP）优先本地 vendor 裁剪，控制 bundle 体积
8. 响应式 + `prefers-reduced-motion` + 移动端验证（坑8 的上下文丢失同理）
9. `npm run build` 通过 + Playwright 双视口回归（第四节脚本套路）

## 八、GlassIcons 移植记录（2026-12-18）

- 来源：React Bits Glass Icons（<https://www.reactbits.dev/components/glass-icons>），经 shadcn MCP 安装 `@react-bits/GlassIcons-TS-CSS`（TS + 纯 CSS，无外部依赖；WebGL2 折射，失败时降级 SVG 滤镜 + CSS）
- 文件：`src/components/GlassIcons.tsx` + `GlassIcons.css`（CLI 原样安装，未改名）
- 使用位置：**控制台仪表盘（`#/console`）主区底部居中**（`src/pages/Console.tsx`）；首页底栏只留 4 个小线稿图标外链（lucide `Sparkles` / `Type` / GitHub mark / `Code2`，悬停 `.hero-link__tip` 胶囊提示，Deep Woods 下切深色）——彩色玻璃图标放首页存在感太强、抢背景焦点（用户反馈 2026-12-18）
  - 数据统一在 `src/data/credits.tsx`：`CREDIT_LINKS`（label / hint / href / 首页 `icon` / 控制台 `glass` 配置）→ `GLASS_CREDIT_ITEMS`
  - console props：`size={compact ? 44 : 52}`、`gap={compact ? 22 : 30}`（`matchMedia('(max-width: 639px)')`；手机端主区内容宽仅 275px，52px 一排 298px 会换行）、`columns={4}`、`labels="always"`、`hover="lift"`、theme 用默认 dark
  - 图标素材在 `src/assets/credits/`，通过 Vite `import` 走 `/assets`；**不要放 `public/`**——本地 FastAPI 只逐路由托管 dist 根目录已知文件，新目录会 404（GitHub Pages 没这个问题，但本地会坏）
  - CSS 微调在 `src/index.css`：`.glass-icon--img`（glyph 54%）、`.glass-icon--avatar`（glyph 66% + 圆形裁切）
- 坑 1：registry 的 TS-CSS 版 className 模板少一个空格（`glass-icons${intro ? 'is-intro' : ''}` 渲染成 `glass-iconsis-intro`），根容器没有 `.glass-icons` 类 → flex 布局失效、图标叠成一团；已本地修为 `' is-intro'`
- 坑 2：标签 `.glass-icon-label` 绝对定位在图标下方（图标高 + 26px），外层 pb 不够会被 `h-screen overflow-hidden` 裁掉；控制台 `main` 自带 `pb-6` + 外层 `pb-2`（合计 32px）
- 验证（2026-12-18 第二轮）：控制台桌面 1440×900 → 4×52px 一排居中于主区、标签底部 893.6 < 900；控制台手机 375×812 → 4×44px（宽 242）标签底部 805.6 < 812；首页 1440×900 / 375×812 → 4 个 18px 图标居中、tooltip 悬停出现；Deep Woods 下图标色 `rgba(24,44,65,0.55)`
