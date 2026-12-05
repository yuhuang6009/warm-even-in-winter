# 核心文件现状（Core Files Status）

> 更新日期：2026-10-31
>
> 给维护 / 接手本网站的人看的「每个核心文件是什么、什么状态、动它要小心什么」，
> 以及从历史踩坑里总结的「不该犯的错」清单。动手改代码前建议先通读一遍。
>
> 网站总览、部署方式、三部分架构与仓库关系见根目录 `README.md`。

---

## 一、总览

| 文件 | 职责 | 状态 |
| --- | --- | --- |
| `index.html` | HTML 入口：字体预连接、favicon、`<div id="root">` | ✅ 稳定 |
| `vite.config.ts` | Vite 配置（仅 react 插件） | ✅ 稳定 |
| `src/main.tsx` | React 挂载（StrictMode） | ✅ 稳定 |
| `src/App.tsx` | HashRouter + 四路由（`/` `/console` `/skills` `/photos`） | ✅ 稳定 |
| `src/index.css` | Tailwind + 玻璃拟态 + WarpText 撑高 + 转场遮罩 + 动画 | ✅ 稳定（撑高数字勿乱改） |
| `src/warp-text.js` | WarpText 原生 ESM 模块（WebGL 文字动效） | ✅ 稳定（见「不该犯的错」） |
| `src/vendor/ogl/` | 本地 OGL WebGL 库（ESM 源码，未走 npm） | ✅ 可用（体积待裁剪） |
| `src/pages/Home.tsx` | 首页（视频背景 + WarpText + 订阅 + 转场） | ✅ 稳定（作品集链接按后端探测切换） |
| `src/pages/Console.tsx` | 工作台（玻璃 UI + 账号 + 登出 + 侧边栏跳 Skills / 照片墙） | ✅ 稳定（设置页挂载 PhotoManager） |
| `src/pages/Skills.tsx` + `skills.css` | 技能档案（AccordionGallery） | ✅ 稳定 |
| `src/pages/Photos.tsx` + `photos.css` | 照片墙独立页（全屏 DriftWall + 返回控制台，动态照片） | ✅ 稳定（本地 API 驱动，未部署） |
| `src/components/AccordionGallery.tsx` + `.css` | GSAP 手风琴画廊 | ✅ 稳定（相对原版有扩展） |
| `src/components/DriftWall.tsx` + `.css` | 照片墙组件（React Bits Drift Wall TS 移植） | ✅ 稳定 |
| `src/components/PhotoManager.tsx` + `.css` | 控制台设置页照片管理（上传 / 替换 / 排序 / 轮次 / 删除） | ✅ 本地可用（静态托管只读） |
| `src/hooks/usePhotos.ts` | 照片加载、5 秒超时、静态回退、重试 | ✅ 稳定 |
| `src/lib/backend.ts` | `BACKEND` / `apiUrl()` / `mediaUrl()` | ✅ 稳定 |
| `src/lib/photos.ts` | 照片类型、校验、API 请求、`buildWallItems()` | ✅ 稳定 |
| `src/data/skills.ts` | 技能数据（14 组 / 144 包） | ⚠️ 自动生成，勿手改 |
| `scripts/gen-skills.mjs` | 扫描 `~/.claude/skills` 重新生成数据 | ✅ 可用 |
| `REACT_BITS_NOTES.md` | WarpText 移植踩坑笔记 | ✅ 必读 |
| `README.md` | 网站完整 Readme（功能 / 部署 / 维护） | ✅ 当前 |

---

## 二、各核心文件详述

### 1. 路由与入口（App.tsx / main.tsx / index.html）

- 使用 **HashRouter**，所以地址是 `#/`、`#/console`、`#/skills`、`#/photos`——静态托管零配置，不需要 rewrite。
- `main.tsx` 用了 StrictMode（开发期 effect 会双跑，WarpText 的动态 import 已做幂等处理）。
- `index.html` 标题为「冬だが暖かい — Warm Even in Winter」，字体 Instrument Serif（Google Fonts 预连接）。

### 2. 首页 Home.tsx

- 4 段 CloudFront AI 视频做背景，交叉淡入（1s），透明 PNG 火车图层带 `train-bob` 上下浮动。
- WarpText 只作用于 **h1 和 hero 描述**两个元素；底部统计条等普通文字**不要**再加 `data-warp-text`（见坑 9）。
- 场景换肤：切到 Deep Woods（activeVideo === 2）文字变深蓝 `#182C41`，延迟 **800ms** 再 `refreshColors()`（见坑 4）。
- 邮箱订阅 → `POST /api/early-access`（占位接口，纯静态托管下 404 走错误态）。
- 订阅成功后按钮变「登录」，账号存 `localStorage['lumora.user']`，进入 `#/console`。
- 「作品集」运行时探测 `/api/projects`：FastAPI 可用时指向 `${BACKEND}/portfolio`，纯静态托管（GitHub Pages）失败时回退 `#/skills`，不会 404。
- 「工作台」走站内路由 `#/console`；「进入工作台 ⚡」在 FastAPI 可用时指向 `${BACKEND}/workbench`（完整工作台入口），纯静态托管失败时回退 `#/console`。启动器打开的是 lumora 首页 `/`。

### 3. 控制台 Console.tsx

- 全屏《夏日重现》背景（`src/assets/summer.jpg`）+ `bg-black/15` 暗化，保证玻璃文字可读且透图。
- 玻璃体系：`liquid-glass`（胶囊 / 边框）、`glass-panel`（面板）、`glass-text`（文字）——都定义在 `src/index.css`。
- 顶栏显示 `localStorage['lumora.user'] || '访客'`，登出时清除 localStorage 并回首页。
- 「我的 Skills」跳 `#/skills`；「照片墙」跳 `#/photos`；两者都只是导航，不再在控制台内嵌组件。
- 「设置」渲染 `PhotoManager`：本地 FastAPI 可用时可完整增删改照片与轮次；接口不可用时显示只读提示和重试按钮，不伪造本地状态。支持 `?tab=settings` 直接打开设置。
- 桌面侧边栏与移动端抽屉共用 `NAV` 数组；`switchTab()` 对 `skills` / `photos` 直接 `navigate()`，并先关闭抽屉。

### 4. Skills 技能档案页（Skills.tsx + skills.css）

- 用 `AccordionGallery`：`trigger="hover"`（悬停展开）、`expandRatio=0.58`、`height=540`、紫色 accent。
- 14 组数据来自 `src/data/skills.ts`（脚本生成），`TOTAL_SKILLS` 实时汇总。
- 详情卡片（`.ag-card`）在 `skills.css`：技能标签墙可滚动、安装命令块点击复制、来源链接（有 github 才渲染成链接，否则纯文本）。

### 5. AccordionGallery（组件）

- React Bits 的 JS+CSS 变体 + GSAP。相对原版扩展了：
  - `content?: ReactNode` 详情面板（blur 卡片，内部可滚动，`stopPropagation` 防止触发收起）；
  - `active` 支持 `null`：再次点击当前面板可收起；
  - `gradient` 渐变占位（无图时使用）；
  - 移动端 `@media (max-width: 520px)` 自动切纵向堆叠。
- 实现：`ResizeObserver` 测容器 → 设 `--ag-media-size` → `gsap.timeline()` 布局，首次渲染不播动画。

### 6. WarpText（warp-text.js + vendor/ogl）

- 原生 ESM：模块加载即扫描 `[data-warp-text]` 自动初始化；`window.warpText` 暴露全局 API（`setTextFor` / `refreshColors` / `getInstances`）。
- 依赖本地 `vendor/ogl`（ESM 源码 + 相对路径导入），未走 npm（坑 10）。
- 关键防御：`MutationObserver` 守护 `warp-text` class，防止 React 重渲染覆盖 className 导致塌陷（坑 3）。
- 撑高 CSS 在 `index.css`：`.warp-text { min-height: 2.82em }`、`.hero-desc.warp-text { min-height: 8.5em }`——**em 单位**跟随响应式字号类，各级断点天然正确，勿写死 px。

### 7. 技能数据（data/skills.ts + gen-skills.mjs）

- `src/data/skills.ts` 首行注明「自动生成，勿手改」，来源 `C:\Users\huang\.claude\skills`（144 个包）。
- 重新生成：`node scripts/gen-skills.mjs`。分组是 **14 条正则规则按顺序命中**，未命中落入兜底「效率小工具」。
- 4 张封面图（1015 / 1018 / 1039 / 1043）循环分配。

### 8. 照片墙页（Photos.tsx + photos.css）

- 独立全屏路由 `#/photos`。控制台侧边栏「照片墙」与移动端抽屉都导航到这里；左上角「返回控制台」回 `#/console`。
- 结构：`.photos-page`（`100vh` flex column）→ 压暗虚化的 `summer.jpg` 背景 + `.photos-vignette` + 两团 `.photos-glow` → 头部（返回按钮 / 标题 / 张数）→ `.photos-stage`（`flex:1; min-height:0`）放 `DriftWall` → 页脚提示。
- 图片：`usePhotos()` 请求 `/api/photos`，`buildWallItems()` 按轮次展开；第 N 轮整体错开一位（`photos[(index + round) % photos.length]`），避免整列重复。默认 5 张种子 × 3 轮。
- 回退：API 失败 / 超时 → `fallbackState()` 的 5 张内置图；API 成功但清单为空 → 空状态「还没有照片」+ 去设置页按钮，**不回退内置图**。
- 加载中不渲染 DriftWall，避免空 `items` 初始化后再换数据导致动画状态混乱；`items` 用 `useMemo` 固定，避免无关重渲染重置。
- 响应式（JS 按视口切换）：≥1440 / ≥1024 / ≥640 / 手机 → 6 / 5 / 4 / 3 列；`tileWidth` 200 / 190 / 150 / 108；`gap` 16 / 10。
- 参数：`tilt=12`、`turn=-10`、`speed=24`、`lift=52`、`dim=0.8`、`overlayOpacity=0.2`。全屏深色舞台是为了让照片不发灰，同时保留氛围背景。
- 轮次 1–6、最多 60 张；计数显示 `${photos.length} 张 · ${rounds} 轮`。

### 8.1 照片管理（PhotoManager + usePhotos + lib/photos）

- 后端存储：图片 `workstation/ai-workbench/data/photos/`，清单 `data/photos.json`；URL 前缀 `/uploads/photos/`。
- 不支持写 `src/assets`：Vite 源码目录是构建期输入，浏览器运行时无法写入，也不会进入 `dist/`。
- 上传限制：JPEG / PNG / GIF / WebP（按文件签名），单张 ≤ 10 MB，最多 60 张；服务端 UUID 命名，拒绝 SVG。
- API：`GET/POST /api/photos`、`POST /api/photos/reorder`、`PUT /api/photos/settings`、`PATCH/DELETE /api/photos/{id}`、`PUT /api/photos/{id}/image`。
- 写操作要求 loopback 客户端（可选 Origin 也必须是 loopback）；读取不限。静态托管没有写接口，因此设置页只读。
- 交互细节：拖拽或加号打开多选文件；逐张顺序上传，失败保留已成功部分；标题失焦 / 回车保存；替换用隐藏 input + `replaceTarget`；删除有 `window.confirm`；排序用上移 / 下移按钮；轮次用 draft + 保存按钮。
- CSS：面板固定头部 / 底部状态、中间内部滚动；手机端 2 列网格、操作按钮 2×2 网格（36px 高），避免 290px 抽屉宽度下按钮过窄。

### 9. DriftWall（照片墙组件）

- 来源：React Bits Drift Wall；许可证为 **MIT + Commons Clause**（可用于个人/商业网站，不可单独售卖或再分发组件本身，需保留版权声明）。
- 可复用原始素材（JS 源码 / CSS / 官方用法 / Copy for AI 提示词 / LICENSE / 预览图 / 中文说明）在 `../../react-bits/drift-wall/`，不要只复制 lumora 里的 TS 版。
- 本站为 TypeScript 移植：`src/components/DriftWall.tsx` + `DriftWall.css`，无额外依赖；`items` 改为必填（不再使用 picsum 默认图），并新增 `overlayOpacity`（默认 0.42）。
- 关键行为：列方向交替漂移；悬停列会减速停下；悬停图 `translateZ(lift)` 抬起、恢复彩色、清除蒙层；指针视差让整面墙轻微旋转；`prefers-reduced-motion` 下完全停止漂移。
- 响应式由 JS 属性控制：`Photos.tsx` 根据视口宽度给 6 / 5 / 4 / 3 列和 200 / 190 / 150 / 108 px 的 `tileWidth`；父容器必须有高度（`.photos-stage` 的 `flex:1 + min-height:0`），否则根节点 `height:100%` 会塌成 0。
- TS 注意：`@types/react` 没有 `data-${string}` 索引签名，`data-tile-id` / `data-col` 要直接写在 JSX 元素上，不能塞进公共 props 对象。

---

## 三、「不该犯的错」清单（按重要性排序）

> 每一条都是真踩过 / 可预见的坑。动手前先对照。

1. **React 重渲染覆盖动效组件的 class / style（最严重）**
   - WarpText 往元素上直接加 `warp-text` 类撑高；React 重渲染时用自己记录的 className **整体覆盖**真实 DOM 的 className → 类被抹掉 → 元素塌陷 0×0、布局全乱。
   - 防御（从推荐到兜底）：a) MutationObserver 守护自己的 class；b) 用 inline style（React 只 diff 自己管理的 style 键）；c) 动效组件走原生 ESM + data 属性，React 只负责挂载（本站采用，最省心）。
2. **把不该套动效的文字也加上 `data-warp-text`**
   - 底部统计行加过，文字和布局全乱。WarpText 只用于 h1 和 hero 描述两个元素。
3. **切换场景后取到过渡中间色**
   - `transition-colors duration-700`，600ms 时刷新会读到过渡中间色；必须等过渡彻底完成（800ms）再 `refreshColors()`。
4. **文本清空后元素塌陷**
   - WarpText 接管时 `textContent = ''`，必须用 `.warp-text` 的 `min-height`（em 单位）撑高；数字按「行数 × 行高 ÷ 0.78」先算清楚，别拍脑袋。
5. **字体没就绪就光栅化**
   - 必须 `await document.fonts.ready`，否则用 fallback 字体生成纹理，字会「变」。
6. **行高单位混用**
   - 相对行高（`1.1` / `1.1em`）是相对字号的值，要乘 fontSizePx 换算；先判断 `computed.lineHeight` 是否以 `px` 结尾再处理。
7. ~~**首页导航仍指向旧站路由**~~（已修复）
   - 「作品集」现在先探测 `/api/projects`：后端可用时指向 `/portfolio`，纯静态托管失败时回退 `#/skills`。「工作台」保持 `#/console`，「进入工作台 ⚡」后端可用时指向 `/workbench`。`go()` 按 `href.startsWith('#')` 分流：`#` 开头走 `navigate()`（SPA 站内），其余整页跳转（后端页面）。
8. **邮件订阅没后端**
   - `POST /api/early-access` 在纯静态托管下 404。前端已兜底显示错误态；接入真实后端后无需改前端。
9. **WebGL 上下文丢失不处理**
   - 必须监听 `webglcontextlost` 暂停 RAF；`destroy()` 时 `loseContext()` 释放 GPU 资源。
10. **本地依赖走 npm 有兼容坑**
    - OGL 直接本地 vendor 化（ESM 源码 + 相对路径导入），别改回 npm 版。
11. **初始化时机竞态**
    - WarpText 靠 App.tsx 动态 `import('./warp-text.js')` 保证 DOM 就绪；`ResizeObserver` 监听容器尺寸变化自动重光栅化。
12. **手改自动生成文件**
    - `src/data/skills.ts` 是脚本产物；要改数据改 `scripts/gen-skills.mjs` 的规则后重新生成，别直接编辑（重新生成会覆盖你的改动）。
13. **在后台标签页里验证 CSS 过渡 / rAF 动画**
    - CDP 新建的后台标签页 `document.visibilityState === 'hidden'`，CSS transition 的 `currentTime` 会停在 0，rAF 也不推进；此时读 computed style 会误以为悬停抬起 / 蒙层消失没生效。
    - 验证动效要用可见的 headless Chrome（独立临时 profile + remote debugging），或对元素 `getAnimations().forEach(a => a.finish())` 后再读 computed style。
14. **清空 file input 前没快照 FileList**
    - Chrome 的 `input.files` 是**活引用**：`event.target.value = ''` 会立即清空它，之后再 `Array.from` 得到空数组，上传「无反应」。
    - 正确顺序：`const files = Array.from(event.target.files ?? [])` → `event.target.value = ''` → 用快照继续。上传和替换两个 input 都适用。
15. **把「API 成功但为空」也当成失败回退**
    - 空清单是用户的真实状态，回退内置图会让人以为删除没生效。只有网络错误、超时、非 2xx、JSON 非法才回退；空数组显示空状态。
    - 同理，静态托管下设置页必须只读；不要为了「看起来能用」在 localStorage 里伪造一份照片状态。
16. **按固定图块数断言 DriftWall**
    - DriftWall 会按容器高度克隆列内容（`copies` 随视口高度变化），实际 DOM 图块数不是 `items.length`。
    - `data-tile-id` 的格式是 `${col}-${copyIndex}-${itemIndex}`，每个克隆节点都不同；测试要按 `col + itemIndex` 去重（或统计唯一图片 src），不要直接数 `data-tile-id`，也不要断言固定节点数（15 个 items 在 1440×900 下通常渲染 60 个节点）。
17. **在 `src/assets` 里找运行时上传的照片**
    - 上传只写后端 `data/photos/`，不写前端源码目录；`dist/` 也不会自动更新。排查「照片没出现」先看 API 和清单，而不是 assets。

---

## 四、部署现状（2026-09-28 核查）

- **仓库**：`yuhuang6009/warm-even-in-winter`（原 `lumora`，2026-09-28 改名）。
  本地路径 `D:\Claude Project\learning for myself\vibecoding\lumora`，git 干净。
- **线上**：<https://yuhuang6009.github.io/warm-even-in-winter/> —— GitHub Pages，
  push 到 `main` 由 `.github/workflows/deploy.yml` 自动构建部署。
- **构建**：`npm run build`（`tsc -b` + Vite 8）✅ 通过，产物 `dist/` 约 1.4MB。
- **本地预览**：`workstation/ai-workbench/main.py`（FastAPI）会把 `dist/` 托管在
  `http://127.0.0.1:8000`；改完前端需先 `npm run build` 才生效。
  或 `cd dist && python -m http.server 8000`（此时照片 API 不可用，照片墙走内置图、设置页只读）。
- **照片数据**：`workstation/ai-workbench/data/photos.json` + `data/photos/` 是本地个人数据，
  已加入后端 `.gitignore`；照片管理仅在本地 FastAPI 下可写，GitHub Pages 线上无上传能力。
- **改名不影响部署**：`vite.config.ts` 的 `base: './'` 是相对路径，产物可在任意子目录运行，
  仓库改名后**无需**改配置或重新设置 Pages。

> ⚠️ 本文件与旧版 `README.md` 曾是近重复内容，2026-09-28 已拆分职责：
> `README.md` 只讲**整站总览与部署**，本文件讲**核心文件现状与踩坑清单**。修改时别再互相复制。
