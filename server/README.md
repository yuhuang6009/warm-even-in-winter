# Server — FastAPI 后端

本目录是 `warm-even-in-winter` 的 FastAPI 后端；前端 SPA 在仓库根目录，构建产物为 `../dist/`。
短链接说明：这是完整网站的后端，不再依赖独立的 `AI-Workbench` 仓库。

## 托管内容

| 路径 | 说明 |
| --- | --- |
| `/` | 前端 SPA（`../dist/index.html`，先执行 `npm run build`） |
| `/portfolio` | 作品集整合版（`static/portfolio`，含项目页与小暖聊天） |
| `/workbench` | Workbench 入口与工作台（`static/workbench`） |
| `/api/projects` | 项目列表（`data/projects.json`） |
| `/api/chat/xiaonuan` | 作品集小暖聊天（OpenRouter） |
| `/api/chat/workmate` | 工作台 WorkMate 聊天（DeepSeek SSE） |
| `/api/weather`、`/api/usage`、`/api/balance` | 天气、Token 用量、余额 |
| `/api/photos` | 照片墙 API（图片在 `data/photos/`，清单在 `data/photos.json`） |
| `/api/lab/status`、`/api/lab/render` | 本地 ManimGX 动画渲染（需要 `../lab-manimgx/.venv`） |

## 启动

```bash
# 仓库根目录：构建前端
npm install
npm run build

# 启动后端
cd server
python -m venv .venv
./.venv/Scripts/pip install -r requirements.txt   # Windows
# source .venv/bin/activate && pip install -r requirements.txt  # macOS / Linux

./.venv/Scripts/python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Windows 也可以双击 `server/start.bat`（自动创建 venv、启动并打开浏览器）。

## 配置

复制 `.env`（不提交到 Git）并填写密钥：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | 是（WorkMate 聊天） | DeepSeek 平台 API Key |
| `OPENROUTER_API_KEY` | 是（小暖聊天） | OpenRouter API Key |
| `QWEATHER_API_HOST` / `QWEATHER_API_KEY` | 可选 | 和风天气；不填自动回退 Open-Meteo |
| `DEFAULT_CITY` | 可选 | 默认城市，默认 `长沙` |

## 数据与安全

- `server/data/` 是运行时数据：`photos/`、`photos.json`、`usage.json`、`early-access.json` 都不入库。
- `.env`、个人照片、AI Lab 的 venv 与渲染输出都在 `.gitignore` 中。
- 照片与 AI Lab 的写操作只允许 loopback 访问。
- AI Lab 会在本机执行编辑器中的 Python 代码；只运行信任的片段。渲染超时 90 秒，单任务锁。

## 部署

- **前端**：GitHub Pages 只发布根目录 `dist/`（见 `.github/workflows/deploy.yml`），不会发布 `server/`。
- **后端**：必须部署到能运行 Python 的环境（Render / Fly.io / Docker / VPS）。仓库根目录的
  `Dockerfile` 会先构建前端，再把 `dist` 与 `server` 一起打进镜像；运行时挂载 `server/data` 持久化照片与用量。
- 前后端分离部署时，前端构建需注入 `VITE_BACKEND_URL=https://后端域名`，并给 FastAPI 配置 CORS。
