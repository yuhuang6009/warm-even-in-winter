# 冬だが暖かい — Warm Even in Winter

> *Already finding warmth in a noisy world*

一个 AI 学习者的个人网站。站名「冬だが暖かい」（冬日却温暖）即站点气质：在喧嚣世界里已经找到了暖意。

**线上地址：<https://yuhuang6009.github.io/warm-even-in-winter/>**

> ℹ️ 本仓库现在是整站的**单仓库源码**：前端 SPA 在根目录，FastAPI 后端与作品集 / Workbench
> 整合版在 `server/`。`anime-portfolio` 与 `AI-Workbench` 是历史独立仓库，保留作参考；
> GitHub Pages 只发布前端 `dist/`，后端需要单独部署。

---

## 一、整站由三部分组成

| 部分 | 内容 | 技术栈 | 代码位置 | 线上状态 |
| --- | --- | --- | --- | --- |
| ① **前端首页 SPA** | 首页 / 控制台 / 技能档案 / 照片墙 / 日记 | React 18 + Vite + TS | **本仓库根目录** | ✅ 已上线 |
| ② **作品集站** | `/portfolio`、项目页、小暖聊天 | FastAPI + 原生 JS/CSS | `server/static/portfolio` | ⬜ 未部署 |
| ③ **Workbench** | `/workbench`、天气 / 算力 / 计划 | FastAPI + 原生 JS/CSS | `server/static/workbench` | ⬜ 未部署 |

### 仓库关系（重要）

- 本仓库已在 `server/` 中包含完整后端：来自 `AI-Workbench` **2026-08-24 的「三站合一」整合版**，包含 `/portfolio`、`/workbench` 与全部 API。
- `anime-portfolio` 是 **2026-08-03 的早期独立版**，路由为 `/`、`/projects`、`/chat`，聊天接口为 `/api/chat`；保留作历史参考。
- `AI-Workbench` 仍保留为独立的 Workbench 版本；本仓库 `server/` 是当前完整的整合源码。
- 本地开发目录常见布局：`lumora/`（本仓库，含 `server/`）、`workstation/ai-workbench/`（历史后端副本）、`anime-portfolio/`（历史独立版）。**不要因为本地文件夹叫 `ai-workbench` 就认为它就是唯一后端**——当前 canonical 后端在 `server/`。

本仓库的构建产物 `dist/` 有两条使用路径：

- **GitHub Pages**：只发布 `dist/`（当前线上方式）。
- **本地 / 自托管完整架构**：由 `server/` 的 FastAPI 托管 `dist/` 以及作品集、Workbench 与 API；
  启动方式见「本地开发」与 `server/README.md`。

---

## 二、前端 SPA 的六个页面

站点用 **HashRouter**，所有路由都是 `#/xxx`，静态托管零配置。前五个页面已上线；AI 实验室在线上为展示模式。

| 页面 | 路由 | 说明 |
| --- | --- | --- |
| 首页 | `#/` | 4 段 AI 生成视频背景可切换（Golden Hour / Still Water / Deep Woods / Quiet Dawn）+ 透明 PNG 火车图层 + WarpText WebGL 文字动效 + 邮件订阅 + 底部小图标外链（Stillmind / Warp Text / GitHub / Source，悬停显示提示）+ 全站页面转场；纯静态托管下导航只保留「进入控制台」；左上角「冬だが暖かい」是纸面主题入口 |
| 纸面主题（1-bit，独立站） | https://yuhuang6009.github.io/anno-paper/ | 已拆为独立仓库 [yuhuang6009/anno-paper](https://github.com/yuhuang6009/anno-paper)（不在此仓库构建）；入口为首页左上「冬だが暖かい」；白纸黑墨 1-bit 像素风，自有子页 About / Watching / Music / Chapters。详见下节「纸面主题」 |
| 控制台 | `#/console` | 全屏《夏日重现》背景 + 玻璃拟态 UI（`liquid-glass` / `glass-panel` / `glass-text`）+ 仪表盘底部 GlassIcons 玻璃图标外链（Stillmind / Warp Text / GitHub / Source）+ 顶栏账号（localStorage 记忆）+ 登出 + 移动端抽屉导航（「我的Skills」「照片墙」「日记」「AI 实验室」跳转独立页面）；「设置」内置照片墙管理（需本地 FastAPI） |
| 照片墙 | `#/photos` | 全屏 React Bits Drift Wall 透视照片墙：持续漂移、悬停列减速 / 单张抬起、指针视差、边缘渐隐，支持漂移墙 / 网格双样式；本地 API 可用时读取 `data/photos.json`，静态托管回退 5 张内置素材；左上角返回控制台 |
| 日记 | `#/diary` | 星空 Particles 背景 + 本地 IndexedDB 日记本：自动保存、标签筛选、专注模式、打字统计、随机回顾、导出 / 导入 JSON；数据只存在当前浏览器 |
| AI 实验室 | `#/lab` | ManimGX 的 Python 动画实验台：本地可编辑代码并调用 `server/` 的 `/api/lab/render` 渲染 MP4；线上只读展示预渲染示例、示例代码与资源链接 |
| 技能档案 | `#/skills` | 手风琴画廊（AccordionGallery，GSAP）展示 **14 组 / 144 个真实技能包**，悬停展开、方向键切换、详情卡片含技能标签墙与可复制安装命令 |

### 纸面主题（独立站：`anno-paper`）

- 2026-12-18 从本仓库拆为独立静态站点：[yuhuang6009/anno-paper](https://github.com/yuhuang6009/anno-paper) → https://yuhuang6009.github.io/anno-paper/ （GitHub Pages from `main` root，纯静态无构建；本仓库不再包含纸面主题代码）
- **入口**：主站首页左上「冬だが暖かい」是 `<a href="https://yuhuang6009.github.io/anno-paper/">`；纸面站 masthead 的 `HUANG YU` → `#/`（纸面首页），旁边 `← back` → 本主站（`data.js` 的 `homeHref`）
- 内容（NOW / 时间线 / Watching 动漫架 / Music 歌单 / 头像位图 / 小猫 walker / 节气节日 / 社交链接）全在 **anno-paper 仓库的 `data.js`**，改法、预览参数（`?weather=…`、`?day=2026-12-22`）与部署说明见该仓库 README
- **署名**：设计基于 [xinrui-z.github.io](https://github.com/xinrui-z/xinrui-z.github.io)（MIT，© 2026 Xinrui Zhou）；`LICENSE` 与 `fonts/OFL.txt` 随 anno-paper 仓库带上，页脚有 credit 行

---

## 三、技术栈

- **框架**：React 18 + TypeScript（`tsc -b` 严格构建）
- **构建**：Vite 8 + Oxlint
- **样式**：Tailwind CSS 3 + 手写 CSS（玻璃拟态、动画、响应式）
- **路由**：react-router-dom 7，**HashRouter**（`#/xxx`，静态托管零配置）
- **动效**：
  - *WarpText*：WebGL 文字弯曲 / 透镜 / 波纹 / RGB 折射（原生 ESM + 本地 `vendor/ogl`，非 React 组件）
  - *AccordionGallery*：GSAP 手风琴画廊
  - *DriftWall*：React Bits 透视照片墙（纯 React + CSS，无额外依赖）
  - *Particles*：星空粒子背景（GLSL 着色器，悬停视差 / 点击爆散）
  - *GlassIcons*：React Bits 液态玻璃图标链接（WebGL2 折射 + 降级 SVG 滤镜，控制台仪表盘底部；见 `REACT_BITS_NOTES.md` 第八节）
  - *ShinyText / BlurText*：流光标题与逐字模糊浮现（BlurText 依赖 `motion`）
  - *CommandPalette*：`cmdk` + Radix Dialog；*Toast*：`sonner`
- **图标**：lucide-react
- **字体**：Instrument Serif（Google Fonts）+ system-ui 中文

---

## 四、本地开发

```bash
npm install        # 安装依赖
npm run dev        # 本地开发（Vite dev server）
npm run lint       # Oxlint 静态检查
npm run build      # 类型检查 + 生产构建 → dist/
npm run preview    # 本地预览构建产物（默认 http://localhost:4173）
```

### 完整站（前端 + 后端）

```bash
npm run build
cd server
python -m venv .venv
./.venv/Scripts/pip install -r requirements.txt   # Windows
./.venv/Scripts/python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Windows 一键启动：双击仓库根目录的 `start.bat`。它会自动构建前端、创建后端 venv、启动
`http://127.0.0.1:8000/` 并打开浏览器。只想启动后端时也可以双击 `server/start.bat`。
后端细节见 `server/README.md`。

---

## 五、构建与部署

### 自动部署（当前方式）

推送到 `main` 即由 `.github/workflows/deploy.yml` 自动构建并发布到 GitHub Pages：

```
push main → npm ci → npm run build → 上传 dist/ → deploy-pages
```

**改仓库名不需要重新配置**：`vite.config.ts` 里 `base: './'` 是相对路径，产物在任何子目录下都能跑。

> GitHub Pages 只能托管静态前端；FastAPI 后端（作品集 / Workbench / 照片 API）需要独立部署环境
> （Render / Fly.io / Docker / VPS 等）。前后端分离时，构建前端需按下方「接入后端时」注入后端地址。

### 手动 / 其他平台

因是 HashRouter，**不需要任何服务端 rewrite 配置**，把 `dist/` 原样上传即可：

- **Vercel / Netlify**：构建命令 `npm run build`，发布目录 `dist`
- **本地（Python）**：`cd dist && python -m http.server 8000` → `http://127.0.0.1:8000/#/`
- **本地（Node）**：`npm run preview`（默认 4173 端口）
- **Nginx**：root 指向 `dist/`，无需 `try_files` 重写

### 接入后端时

后端部署好后，构建时注入后端地址，首页导航会自动切换为跳转后端页面：

```bash
VITE_BACKEND_URL=https://你的后端域名 npm run build
```

（在 GitHub Actions 里则加为该 job 的 `env`。）

### Docker（SPA + FastAPI 单镜像）

仓库根目录的 `Dockerfile` 会先构建前端，再把 `dist/` 与 `server/` 一起打进镜像：

```bash
docker build -t warm-even-in-winter .
docker run --rm -p 8000:8000 \
  --env-file server/.env \
  -v "$PWD/server/data:/app/server/data" \
  warm-even-in-winter
```

`.env`、照片和 AI Lab 的 venv 不会进入镜像；运行时通过 volume 挂载 `server/data/` 持久化照片与用量。
容器内没有 ManimGX 环境，`/api/lab` 会返回不可用（AI Lab 设计为本地功能）。

---

## 六、当前限制（纯静态托管下）

本仓库目前只做了纯静态部署，以下功能**有意未接入**：

- **首页导航只保留「进入控制台」**。后端的 `/portfolio`、`/workbench` 等尚未部署，
  指向它们会 404，故纯静态托管下不显示；本地 FastAPI 可用时仍保留作品集 / 控制台 / 进入工作台导航。
  `go()` 按 `href.startsWith('#')` 分流，两种跳转都支持。
- **邮件订阅**调用 `POST /api/early-access`，纯静态下该接口不存在会 404，
  前端已兜底显示错误态，属占位演示；接入真实后端后无需改前端。
- **控制台「设置」页**在本地 FastAPI 下可增删改照片、调整轮次；纯静态托管时自动变成只读提示。
- **照片墙**在本地 API 可用时以 `data/photos.json` 为准；纯静态托管（GitHub Pages）下回退到 5 张内置素材（4 轮）。空照片清单不会误回退，会显示「还没有照片」引导去设置页。
- **日记**完全离线：数据存浏览器 IndexedDB，不经过后端；换浏览器 / 清理站点数据会丢，需用导出 JSON 备份。

---

## 七、技能数据维护（重要）

`src/data/skills.ts` 由 `scripts/gen-skills.mjs` **自动生成**，**不要手改**。
它扫描本机 `~/.claude/skills` 的真实技能包，按 14 条正则规则分组，
并挑出带 `github` frontmatter 的技能作为该组来源链接。

新增 / 删除本机技能后重新生成：

```bash
node scripts/gen-skills.mjs   # 重新扫描并写回 src/data/skills.ts
npm run build                 # 重新构建
```

分组规则、图片循环、frontmatter 解析（含折叠多行 description）都在脚本里，改分组前先读脚本。

---

## 八、目录结构

```
.
├─ index.html                     # 入口 HTML（字体预连接 + favicon）
├─ src/
│  ├─ main.tsx                    # React 挂载入口
│  ├─ App.tsx                     # HashRouter 路由（/  /console  /skills  /photos  /diary）
│  ├─ index.css                   # Tailwind + 玻璃拟态 + WarpText 撑高 + 转场遮罩
│  ├─ warp-text.js                # WarpText 原生 ESM 模块（data-warp-text 自动初始化）
│  ├─ vendor/ogl/                 # 本地裁剪的 OGL（WebGL 库，ESM 源码）
│  ├─ assets/                     # 图片（技能封面、summer.jpg、photo-wall-1~5 内置照片墙素材）
│  ├─ components/
│  │  ├─ AccordionGallery.tsx     # GSAP 手风琴画廊组件
│  │  ├─ AccordionGallery.css     # 组件配套 CSS
│  │  ├─ DriftWall.tsx            # React Bits 透视照片墙（TS 移植）
│  │  ├─ DriftWall.css            # 照片墙配套 CSS
│  │  ├─ GlassIcons.tsx           # React Bits 液态玻璃图标（首页底栏外链）
│  │  ├─ GlassIcons.css           # 玻璃图标配套 CSS
│  │  ├─ PhotoManager.tsx         # 照片管理面板（上传 / 替换 / 排序 / 轮次 / 删除）
│  │  ├─ PhotoManager.css         # 管理面板配套 CSS
│  │  ├─ Particles.tsx            # React Bits 星空粒子背景
│  │  ├─ BlurText.tsx             # 逐字模糊浮现文字（motion）
│  │  ├─ ShinyText.tsx            # 流光文字
│  │  └─ CommandPalette.tsx       # ⌘K 全局命令面板（cmdk）
│  ├─ hooks/usePhotos.ts          # 照片加载、超时、静态回退与重试
│  ├─ lib/backend.ts              # API / 上传文件 URL 拼接
│  ├─ lib/photos.ts               # 照片类型、校验、API 请求、buildWallItems
│  ├─ lib/diary.ts                # 日记类型、IndexedDB 读写、统计、导入导出
│  ├─ data/skills.ts              # 技能数据（脚本自动生成，勿手改）
│  ├─ data/credits.tsx            # 底部外链数据（首页小图标 + 控制台 GlassIcons 两套 icon）
│  └─ pages/
│     ├─ Home.tsx                 # 首页
│     ├─ Console.tsx + console.css # 控制台（可折叠侧栏；设置页挂载 PhotoManager）
│     ├─ Skills.tsx + skills.css  # 技能档案页
│     ├─ Photos.tsx + photos.css  # 照片墙独立页（DriftWall / GridMotion）
│     ├─ Diary.tsx + diary.css    # 日记页（Particles / 专注模式 / 标签 / 统计）
│     └─ Lab.tsx + lab.css        # AI 实验室（本地 ManimGX / 线上展示模式）
├─ public/lab/                    # AI Lab 预渲染示例视频与封面
├─ server/                        # FastAPI 后端（作品集 / Workbench / 全部 API）
│  ├─ main.py
│  ├─ static/portfolio            # 作品集整合版（/portfolio）
│  ├─ static/workbench            # Workbench（/workbench）
│  ├─ data/                       # 运行时数据（.env/照片/用量均 gitignore）
│  └─ README.md                   # 后端启动、配置与部署
├─ lab-manimgx/                   # 本地 ManimGX 实验环境（.venv 与输出 gitignore）
├─ Dockerfile                     # SPA + FastAPI 单镜像部署
├─ scripts/gen-skills.mjs         # 扫描 ~/.claude/skills 重新生成技能数据
├─ public/                        # favicon / icons、paper/（1-bit 纸面主题：index.html / data.js / script.js / weather.js / styles.css / fonts / LICENSE）
├─ docs/CORE_FILES.md             # 核心文件现状 + 「不该犯的错」清单（维护前必读）
├─ REACT_BITS_NOTES.md            # React Bits 组件移植笔记（必读）
└─ .github/workflows/deploy.yml   # GitHub Pages 自动部署（只发布 dist/）
```

---

## 九、关键实现说明

### 页面转场

全站统一使用固定定位的 `page-transition` 遮罩：进入页面淡出、点击跳转前淡入（420ms），
并由 `pageshow`（bfcache）事件兜底，避免浏览器前进 / 后退残留黑屏。

### WarpText（WebGL 文字）

- 以**原生 ESM + data 属性**方式集成（`data-warp-text` / `data-text`），React 只负责挂载，
  动效层完全独立自管理——因为 WarpText 会清空元素文本、注入 canvas、直接改 class，与 React 重渲染天然冲突。
- 切换 Deep Woods 深色场景时，等待 `transition-colors`（700ms）结束后延迟 800ms 调
  `window.warpText.refreshColors()` 刷新纹理颜色。
- 所有踩坑（文本塌陷、class 被 React 覆盖、字体时机、单位换算、上下文丢失等）详见 **`REACT_BITS_NOTES.md`**。

### AccordionGallery（技能档案）

- 直接使用 React Bits 的 JS+CSS 变体，依赖仅 `gsap`；本站扩展了 `content` 字段（展开时显示详情卡片）、
  `active=null`（再次点击收起）、渐变占位、移动端自动变纵向。
- Skills 页以 `trigger="hover"` 悬停展开，`← →` 方向键 / Tab+Enter 键盘可达。

### DriftWall（照片墙 `#/photos`）

- `src/components/DriftWall.tsx` + `.css`：React Bits Drift Wall 的 TypeScript 移植，无额外依赖；原始素材在 `../react-bits/drift-wall/`。
- 位置：独立全屏页 `src/pages/Photos.tsx` + `photos.css`。控制台侧边栏「照片墙」与移动端抽屉都导航到 `#/photos`，页面左上角可返回控制台。
- 图片：`usePhotos` 从 `/api/photos` 读取；`buildWallItems` 按轮次展开，第 N 轮整体错开一位（`photos[(index + round) % photos.length]`），避免整列重复。静态回退为 5 张内置素材 × 4 轮。
- API 不可用（纯静态托管 / 后端未启动）时回退到 5 张内置图；API 成功但清单为空时显示空状态并引导去设置页，不会误显示内置图。
- 响应式：≥1440px 为 6 列、≥1024px 为 5 列、≥640px 为 4 列、手机 3 列；`tileWidth` 对应 200 / 190 / 150 / 108，`gap` 16 / 10。舞台 `.photos-stage` 用 `flex:1 + min-height:0` 撑满剩余高度。
- 视觉：全屏深色舞台 + 压暗虚化的 `summer.jpg` 氛围底 + 上下边缘渐隐；照片静止时 `dim=0.8`、蒙层 0.2，悬停恢复彩色并抬升 52px。
- 交互：悬停列减速停下、单张图抬起并恢复彩色；鼠标移动带动整面墙倾斜；`prefers-reduced-motion` 下停止漂移。
- 组件参数与原始素材见 `../react-bits/drift-wall/README.md`。

### 照片墙管理（本地 FastAPI）

- 入口：`#/console` → 设置（`PhotoManager`）。支持拖拽 / 文件选择上传、改标题、替换、上移 / 下移、删除（带确认）、轮次 1–6 保存。
- 存储：图片在 `workstation/ai-workbench/data/photos/`，清单位于 `data/photos.json`；上传/删除会同步增删真实文件，重启浏览器和后端都不会丢。
- 素材不写入 `src/assets`：Vite 的源码目录是构建期输入，运行时写入不会自动进入 `dist/`。
- 限制：JPEG / PNG / GIF / WebP，单张 ≤ 10 MB，最多 60 张；服务端按文件签名校验并用 UUID 命名，拒绝 SVG。
- 静态托管：无 `POST/PATCH/DELETE` 能力，设置页显示只读提示，照片页使用内置图。
- 后端默认只允许 loopback 客户端写入；接口与安全细节见 `../workstation/ai-workbench/README.md`。

### AI Lab（`#/lab`）

- 本地：编辑器 → `POST /api/lab/render` → `server/main.py` 在临时目录调用 `lab-manimgx/.venv` 的 `manimgx render`，返回 MP4；仅 loopback、90 秒超时、单任务锁，并剥离模型 API Key。
- 线上：`/api/lab/status` 不可用时自动切换展示模式，播放 `public/lab/manimgx-demo.mp4`，不执行任何代码。
- 示例：内置「基础示例」以及单位圆与正弦、黎曼和、勾股定理、傅里叶画 π、洛伦兹吸引子；后五个来自 [`manimgx/examples`](https://github.com/academa-labs/manimgx/tree/main/examples)（MIT），放在 `public/lab/examples/`。
- 环境：`lab-manimgx/` 需要 Python 3.13+ 与 `manimgx`；首次使用按该目录 `README.md` 创建 `.venv`。

### 控制台交互（⌘K / Toast / 侧栏）

- **命令面板**：`Ctrl/⌘ + K` 或顶栏「搜索」打开；可跳转首页、控制台、设置、照片墙、日记、技能档案，也可直接新建日记。键盘 ↑↓ 选择、Enter 打开、Esc 关闭；样式与站点玻璃拟态一致。
- **Toast**：全局 `sonner`，玻璃皮肤；日记删除后 8 秒内可「撤销」，导出 / 导入 / 照片操作也会给出提示。
- **折叠侧栏**：桌面控制台侧栏可收成图标栏，悬停显示 tooltip，状态存 `localStorage`；移动端仍使用原抽屉导航。

### 日记（`#/diary`）

- 存储：IndexedDB `lumora.diary` / `entries`，只存在当前浏览器；支持导出 / 导入 JSON 备份。
- 写作：标题 + 正文自动保存（600ms 防抖）、心情与标签；标签筛选；随机回顾。
- 专注模式：隐藏页头与列表、编辑区加宽，Esc 退出；状态存 `localStorage`。
- 统计：篇数、连续天数、今日字数；正文下方显示本轮字数与打字速度（连续输入满 2.5 秒后出现）。
- 动效：Particles 星空背景；标题 ShinyText 流光；空状态 BlurText 逐字浮现，均遵循 `prefers-reduced-motion`（BlurText 由 `motion` 的 `MotionConfig reducedMotion="user"` 处理）。
- 长文滚动：正文 textarea 用 `flex: 0 0 auto` 随内容增高，外层 `.diary-sheet` 负责滚动；内容变多时直接增高，避免先收起再测量导致滚动位置回到顶部。

---

## 十、相关仓库与文档

- **作品集历史仓库**：[`yuhuang6009/anime-portfolio`](https://github.com/yuhuang6009/anime-portfolio)
  —— 2026-08-03 的早期独立版，保留作历史参考；当前整合版在本仓库 `server/static/portfolio`
- **Workbench 历史仓库**：[`yuhuang6009/AI-Workbench`](https://github.com/yuhuang6009/AI-Workbench)
  —— 独立 Workbench 版本；当前完整后端在本仓库 `server/`
- **`docs/CORE_FILES.md`** —— 核心文件现状 + 「不该犯的错」清单（维护网站前建议先读）
- **`REACT_BITS_NOTES.md`** —— React Bits 组件移植踩坑记录（WarpText + DriftWall）与验证方法论
- **`../react-bits/drift-wall/`** —— Drift Wall 原始源码 / CSS / AI 提示词 / 许可证 / 中文接入说明（可复用素材）
