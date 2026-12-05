# Lab ManimGX

本地 Python 动画实验环境，供 Lumora 的 `#/lab` 页面调用。

## 环境

- Python 3.13+
- 独立 venv：`.venv/`
- 依赖：`manimgx`（含 CJK 字体）

```bash
python -m venv .venv
./.venv/Scripts/python.exe -m pip install manimgx   # Windows
```

## 命令行渲染

```bash
./.venv/Scripts/manimgx.exe render scenes/lab_sample.py
```

输出 MP4 / storyboard 会写在场景文件旁边。`scenes/` 里的 `.mp4`、`.png` 已在 `.gitignore` 中忽略。

## 与本地网站集成

- 后端：`workstation/ai-workbench/main.py`
  - `GET /api/lab/status`：检查 `.venv` 是否可用
  - `POST /api/lab/render`：把编辑器里的代码写入临时目录，调用 `python -m manimgx render`
  - 仅允许 loopback，90 秒超时，一次只跑一个任务，并剥离模型 API Key
- 前端：`lumora/src/pages/Lab.tsx`（`#/lab`）
  - 本地：编辑器 + 运行 + 视频预览
  - 线上：只读展示预渲染示例（`lumora/public/lab/manimgx-demo.mp4`）

## 注意

- 渲染会执行编辑器中的任意 Python 代码，请只运行自己信任的代码。
- 浏览器版 ManimGX 需要 WebGPU，首次加载约 26MB，且目前不支持中日韩文字；本项目采用本地 CLI 渲染，中文正常。
