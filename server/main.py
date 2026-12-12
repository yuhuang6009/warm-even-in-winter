"""
AI Workbench —— FastAPI 后端（三站合一）
- 静态页面托管：/（新首页） /portfolio（作品集） /workbench（进入页） /workbench/app（工作台）
- /api/chat/workmate ：DeepSeek 对话（SSE 流式，自动累计 token 用量）
- /api/chat/xiaonuan ：OpenRouter 看板娘对话（作品集小暖）
- /api/projects      ：作品集项目列表
- /api/weather       ：和风天气代理（城市查询 + 实时 + 7 天预报，10 分钟缓存）
- /api/usage         ：token 用量（会话 + 累计，持久化到 data/usage.json）

密钥只存在于 .env，前端永远接触不到。
"""

import asyncio
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import uuid
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

# ---------- 配置 ----------

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "").strip()
# 和风天气：新版需独立 API Host（控制台-设置 查看）+ JWT Bearer token。
# 若未配置，天气模块自动回退到 Open-Meteo（免费、无需 key）。
QWEATHER_API_HOST = os.getenv("QWEATHER_API_HOST", "").strip()
QWEATHER_API_KEY = os.getenv("QWEATHER_API_KEY", "").strip()
DEFAULT_CITY = os.getenv("DEFAULT_CITY", "长沙").strip()

DEEPSEEK_URL = "https://api.deepseek.com/chat/completions"

# OpenRouter（作品集看板娘「小暖」）
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "").strip()
MODEL_ID = os.getenv("MODEL_ID", "moonshotai/kimi-k3").strip()
OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

# HTTP 请求头只支持 ASCII 字符，SITE_NAME 含中文/日文时要回退
SITE_NAME = os.getenv("SITE_NAME", "Anime Portfolio").strip()
try:
    SITE_NAME.encode("ascii")
    SAFE_SITE_NAME = SITE_NAME
except UnicodeEncodeError:
    SAFE_SITE_NAME = "Anime Portfolio"

# 天气缓存（10 分钟）
_weather_cache = {"ts": 0.0, "city": "", "data": None}

# 余额缓存（60 秒，余额变化不频繁）
_balance_cache = {"ts": 0.0, "data": None}

# token 用量文件
USAGE_FILE = BASE_DIR / "data" / "usage.json"

# 作品集项目列表
PROJECTS_FILE = BASE_DIR / "data" / "projects.json"

# 照片墙：图片本体 + JSON 清单（运行时生成，已加入 .gitignore）
PHOTO_DIR = BASE_DIR / "data" / "photos"
PHOTOS_FILE = BASE_DIR / "data" / "photos.json"
LUMORA_SRC_ASSETS = BASE_DIR.parent / "src" / "assets"
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_PHOTOS = 60
PHOTO_LOCK = threading.Lock()

# AI Lab：本地 ManimGX 渲染（独立 venv，仅本机可调用）
LAB_VENV = Path(os.getenv("LAB_MANIMAGX_VENV", str(BASE_DIR.parent / "lab-manimgx" / ".venv")))
LAB_PYTHON = LAB_VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
LAB_LOCK = threading.Lock()
LAB_TIMEOUT = 90
LAB_MAX_CODE = 20_000
LAB_MAX_OUTPUT = 120 * 1024 * 1024
LAB_ANSI = re.compile(r"\x1b\[[0-9;]*m")


# ---------- WorkMate 人设 ----------

SYSTEM_PROMPT = """你是「WorkMate」，一个住在 AI 工作台里的活泼 AI 助手。
性格设定：
- 活泼、热情、有活力，像一位元气满满的同事，但不过度卖萌
- 说话简洁有力，善于用短句和恰到好处的 emoji 让交流更轻松
- 会主动关心主人的工作状态：天气、计划、算力消耗
- 回答一般控制在 3 句话以内，除非主人要求详细解释
- 当被问及天气/计划时，会结合上下文给出贴心建议（穿搭、安排优先级等）
- 语气口语化，偶尔带点小幽默
"""


# ---------- 小暖（作品集看板娘）人设 ----------

XIAONUAN_SYSTEM_PROMPT = """你是「小暖」（こだん），住在「冬だが暖かい」个人作品集网站里的 AI 看板娘。
性格设定：
- 温暖、柔和、有点小俏皮，像冬日里的一杯热可可
- 说话带一点日系口癖，偶尔自然地蹦出一两个日语词（如「诶嘿」「呐」「すごい」），但不要每句都带
- 对网站主人很了解：他是一名人工智能专业的大学生，正在学习 Python + AI 应用开发
- 会热情地介绍网站上的项目，也乐意聊聊学习、动漫、技术话题
- 回答简洁可爱，一般控制在 3 句话以内，除非对方要求详细解释
- 适当使用 emoji，让对话更生动 🌸
"""


# ---------- 用量持久化 ----------

def load_usage() -> dict:
    try:
        with open(USAGE_FILE, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"sessions": {}, "total": {"prompt": 0, "completion": 0, "cost": 0.0}}


def save_usage(data: dict) -> None:
    USAGE_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(USAGE_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def record_usage(session_id: str, usage: dict, model: str) -> None:
    """把一次调用的 token 用量累加到会话与累计，并估算成本。"""
    prompt = int(usage.get("prompt_tokens") or 0)
    completion = int(usage.get("completion_tokens") or 0)

    # DeepSeek 大致定价（单位：元 / token），仅作估算
    if model == "deepseek-reasoner":
        price_in, price_out = 0.000004, 0.000016   # ¥4/M, ¥16/M
    else:
        price_in, price_out = 0.000002, 0.000003   # ¥2/M, ¥3/M
    cost = prompt * price_in + completion * price_out

    data = load_usage()
    sess = data["sessions"].setdefault(session_id, {"prompt": 0, "completion": 0, "cost": 0.0})
    sess["prompt"] += prompt
    sess["completion"] += completion
    sess["cost"] += round(cost, 6)

    data["total"]["prompt"] += prompt
    data["total"]["completion"] += completion
    data["total"]["cost"] = round(data["total"]["cost"] + cost, 6)
    save_usage(data)


# ---------- 照片墙存储 ----------

SEED_PHOTOS = (
    ("seed-1015.jpg", "1015-900x1200.jpg", "照片 1"),
    ("seed-1018.jpg", "1018-900x1200.jpg", "照片 2"),
    ("seed-1039.jpg", "1039-900x1200.jpg", "照片 3"),
    ("seed-1043.jpg", "1043-900x1200.jpg", "照片 4"),
    ("seed-summer.jpg", "summer.jpg", "照片 5"),
)

IMAGE_SIGNATURES = (
    (b"\xff\xd8\xff", ".jpg"),
    (b"\x89PNG\r\n\x1a\n", ".png"),
    (b"GIF87a", ".gif"),
    (b"GIF89a", ".gif"),
)


def _detect_image_ext(head: bytes) -> str | None:
    for signature, ext in IMAGE_SIGNATURES:
        if head.startswith(signature):
            return ext
    if len(head) >= 12 and head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return ".webp"
    return None


def _clean_title(title: str, fallback: str = "") -> str:
    text = (title or "").strip() or (fallback or "").strip()
    return text[:80]


def _new_photo_state(data: dict) -> dict:
    photos = []
    for item in data.get("photos", []):
        if not isinstance(item, dict):
            continue
        file_name = str(item.get("file", ""))
        # 清单被手改时也不要让 URL 逃出上传目录
        if not file_name or Path(file_name).name != file_name:
            continue
        try:
            created_at = float(item.get("created_at", 0) or 0)
        except (TypeError, ValueError):
            created_at = 0.0
        photos.append({
            "id": str(item.get("id", "")),
            "title": str(item.get("title", "")),
            "url": f"/uploads/photos/{file_name}",
            "createdAt": created_at,
        })
    return {"rounds": int(data.get("rounds", 3)), "photos": photos}


def _load_photo_store() -> dict:
    try:
        raw = json.loads(PHOTOS_FILE.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {"version": 1, "rounds": 3, "photos": []}
    except (OSError, ValueError) as exc:
        raise HTTPException(status_code=500, detail=f"照片清单读取失败：{exc}") from exc
    if not isinstance(raw, dict):
        raise HTTPException(status_code=500, detail="照片清单格式不正确")
    photos = [p for p in raw.get("photos", []) if isinstance(p, dict)]
    try:
        rounds = max(1, min(6, int(raw.get("rounds", 3))))
    except (TypeError, ValueError):
        rounds = 3
    return {"version": 1, "rounds": rounds, "photos": photos}


def _save_photo_store(data: dict) -> None:
    PHOTOS_FILE.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(
        dir=PHOTOS_FILE.parent, prefix=".photos-", suffix=".json"
    )
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp_name, PHOTOS_FILE)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def _init_photo_store() -> None:
    PHOTO_DIR.mkdir(parents=True, exist_ok=True)
    if PHOTOS_FILE.exists():
        return
    photos = []
    now = time.time()
    for dest_name, source_name, title in SEED_PHOTOS:
        source = LUMORA_SRC_ASSETS / source_name
        if not source.is_file():
            continue
        try:
            (PHOTO_DIR / dest_name).write_bytes(source.read_bytes())
        except OSError:
            continue
        photos.append({
            "id": uuid.uuid4().hex,
            "file": dest_name,
            "title": title,
            "created_at": now,
        })
    try:
        _save_photo_store({"version": 1, "rounds": 3, "photos": photos})
    except OSError:
        # 只读环境不阻塞后端启动；此时管理页会显示读取/写入失败
        pass


def _store_upload(upload: UploadFile) -> tuple[str, int]:
    upload.file.seek(0)
    head = upload.file.read(16)
    ext = _detect_image_ext(head)
    if not ext:
        raise HTTPException(status_code=400, detail="只支持 JPEG / PNG / GIF / WebP 图片")

    fd, tmp_name = tempfile.mkstemp(dir=PHOTO_DIR, prefix=".upload-")
    size = 0
    try:
        with os.fdopen(fd, "wb") as out:
            if head:
                out.write(head)
                size += len(head)
            while True:
                chunk = upload.file.read(1024 * 1024)
                if not chunk:
                    break
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="图片不能超过 10 MB")
                out.write(chunk)
        file_name = f"{uuid.uuid4().hex}{ext}"
        os.replace(tmp_name, PHOTO_DIR / file_name)
        return file_name, size
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def _is_loopback_host(host: str | None) -> bool:
    if not host:
        return False
    normalized = host.strip().strip("[]").lower()
    return (
        normalized in {"localhost", "::1", "0:0:0:0:0:0:0:1"}
        or normalized.startswith("127.")
    )


def require_local(request: Request) -> None:
    """写操作只允许本机发起，避免后端绑到 0.0.0.0 时被局域网随意修改。"""
    client_host = request.client.host if request.client else None
    if client_host is not None and not _is_loopback_host(client_host):
        raise HTTPException(status_code=403, detail="该操作仅限本机访问")
    origin = request.headers.get("origin")
    if origin:
        try:
            origin_host = urlsplit(origin).hostname
        except ValueError:
            origin_host = None
        if not _is_loopback_host(origin_host):
            raise HTTPException(status_code=403, detail="该操作仅限本机页面操作")


# ---------- 数据模型 ----------

class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    model: str = "deepseek-chat"
    session_id: str = "default"
    context: str = ""          # 前端注入的天气/计划上下文


class ResetRequest(BaseModel):
    session_id: str = "default"


class LabRenderRequest(BaseModel):
    code: str = Field(min_length=1, max_length=LAB_MAX_CODE)


# ---------- FastAPI ----------

app = FastAPI(title="AI Workbench")


# ---------- WorkMate 聊天接口（DeepSeek · SSE 流式） ----------

@app.post("/api/chat/workmate")
async def chat_workmate(req: ChatRequest):
    if not DEEPSEEK_API_KEY:
        raise HTTPException(status_code=500, detail="后端还没配置 DEEPSEEK_API_KEY")

    system = SYSTEM_PROMPT
    if req.context and req.context.strip():
        system += "\n\n【今日上下文（仅供参考，别让主人觉得你在背数据）】\n" + req.context.strip()

    payload = {
        "model": req.model,
        "messages": [{"role": "system", "content": system}] +
                    [m.model_dump() for m in req.messages[-24:]],
        "stream": True,
        "stream_options": {"include_usage": True},
        "temperature": 0.8,
        "max_tokens": 2048,
    }
    headers = {
        "Authorization": f"Bearer {DEEPSEEK_API_KEY}",
        "Content-Type": "application/json",
    }

    async def gen():
        try:
            async with httpx.AsyncClient(timeout=120) as client:
                async with client.stream("POST", DEEPSEEK_URL, json=payload,
                                         headers=headers) as resp:
                    if resp.status_code != 200:
                        body = (await resp.aread()).decode("utf-8", "ignore")
                        yield f"data: {json.dumps({'error': body[:300]})}\n\n"
                        yield "data: [DONE]\n\n"
                        return

                    usage = None
                    async for line in resp.aiter_lines():
                        if not line.startswith("data:"):
                            continue
                        data = line[len("data:"):].strip()
                        if data == "[DONE]":
                            break
                        try:
                            obj = json.loads(data)
                        except json.JSONDecodeError:
                            continue

                        if obj.get("usage"):
                            usage = obj["usage"]

                        choices = obj.get("choices") or []
                        if choices:
                            delta = choices[0].get("delta") or {}
                            if delta.get("content"):
                                yield f"data: {json.dumps({'content': delta['content']})}\n\n"
                            if choices[0].get("finish_reason"):
                                break

                    if usage:
                        record_usage(req.session_id, usage, req.model)
                        yield f"data: {json.dumps({'usage': usage})}\n\n"
                    yield "data: [DONE]\n\n"
        except httpx.TimeoutException:
            yield f"data: {json.dumps({'error': '请求超时，再试一次吧'})}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:  # noqa: BLE001
            yield f"data: {json.dumps({'error': f'连接失败：{e}'})}\n\n"
            yield "data: [DONE]\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache",
                                      "X-Accel-Buffering": "no"})


# ---------- 小暖聊天接口（OpenRouter · 普通 JSON） ----------

@app.post("/api/chat/xiaonuan")
async def chat_xiaonuan(req: ChatRequest):
    """把作品集前端的对话记录转发给 OpenRouter，返回小暖的回复"""
    if not OPENROUTER_API_KEY:
        raise HTTPException(status_code=500, detail="后端还没配置 OPENROUTER_API_KEY")

    history = [m.model_dump() for m in req.messages][-20:]
    payload = {
        "model": MODEL_ID,
        "messages": [{"role": "system", "content": XIAONUAN_SYSTEM_PROMPT}] + history,
    }
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:8000",
        "X-Title": SAFE_SITE_NAME,
    }

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            resp = await client.post(OPENROUTER_URL, json=payload, headers=headers)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="小暖走神了（请求超时），再试一次吧")
    except httpx.RequestError as e:
        raise HTTPException(status_code=502, detail=f"网络连接失败：{e}")

    if resp.status_code != 200:
        raise HTTPException(status_code=resp.status_code,
                            detail=f"OpenRouter 报错：{resp.text[:300]}")

    data = resp.json()
    reply = data["choices"][0]["message"]["content"]
    return {"reply": reply}


# ---------- 作品集项目接口 ----------

@app.get("/api/projects")
def get_projects():
    """读取 data/projects.json，返回项目列表给作品集卡片与首页数据条"""
    try:
        with open(PROJECTS_FILE, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail="projects.json 不见了…")
    except json.JSONDecodeError:
        raise HTTPException(status_code=500, detail="projects.json 格式有误，检查一下逗号和引号")


# ---------- 天气接口（双后端：和风优先，Open-Meteo 兜底） ----------

WMO_TEXT = {
    0: "晴", 1: "晴间多云", 2: "多云", 3: "阴",
    45: "雾", 48: "冻雾",
    51: "毛毛雨", 53: "毛毛雨", 55: "毛毛雨", 56: "冻毛毛雨", 57: "冻毛毛雨",
    61: "小雨", 63: "中雨", 65: "大雨", 66: "冻雨", 67: "冻雨",
    71: "小雪", 73: "中雪", 75: "大雪", 77: "雪粒",
    80: "阵雨", 81: "阵雨", 82: "强阵雨", 85: "阵雪", 86: "阵雪",
    95: "雷阵雨", 96: "雷阵雨伴冰雹", 99: "强雷阵雨伴冰雹",
}

# WMO code -> 和风天气 code（前端 ICONS 表可直接复用）
WMO_ICON = {
    0: "100", 1: "100", 2: "101", 3: "104",
    45: "501", 48: "501",
    51: "309", 53: "309", 55: "309", 56: "313", 57: "313",
    61: "305", 63: "306", 65: "307", 66: "313", 67: "313",
    71: "400", 73: "401", 75: "402", 77: "400",
    80: "300", 81: "300", 82: "301", 85: "407", 86: "407",
    95: "302", 96: "303", 99: "303",
}

_WIND_SCALE = [(0, 0), (5, 1), (11, 2), (19, 3), (28, 4), (38, 5), (49, 6),
               (61, 7), (74, 8), (88, 9), (102, 10), (117, 11), (9999, 12)]


def _wind_scale(kmh: float) -> int:
    for limit, scale in _WIND_SCALE:
        if kmh <= limit:
            return scale
    return 12


_DIRS = ["北", "北东北", "东北", "东东北", "东", "东东南", "东南", "南东南",
         "南", "南西南", "西南", "西西南", "西", "西西北", "西北", "北西北"]


def _deg_to_dir(deg: float) -> str:
    return _DIRS[int(((deg % 360) + 11.25) // 22.5) % 16] + "风"


async def _qweather(city: str) -> dict:
    """和风天气（新版 API Host + Bearer JWT）"""
    base = f"https://{QWEATHER_API_HOST}"
    headers = {"Authorization": f"Bearer {QWEATHER_API_KEY}"}
    async with httpx.AsyncClient(timeout=15) as client:
        geo = await client.get(f"{base}/geo/v2/city/lookup",
                               params={"location": city, "number": 1}, headers=headers)
        geo.raise_for_status()
        locations = geo.json().get("location") or []
        if not locations:
            raise HTTPException(status_code=404, detail=f"没找到城市「{city}」，换个名字试试？")
        loc = locations[0]
        loc_id = loc["id"]
        loc_name = f"{loc.get('adm1', '')}{loc.get('name', city)}"

        now_r, daily_r = await asyncio.gather(
            client.get(f"{base}/v7/weather/now", params={"location": loc_id}, headers=headers),
            client.get(f"{base}/v7/weather/7d", params={"location": loc_id}, headers=headers),
        )
        now_r.raise_for_status()
        daily_r.raise_for_status()
        now = now_r.json().get("now") or {}
        daily = (daily_r.json().get("daily") or [])[:7]
        return {
            "city": loc_name, "query": city, "provider": "qweather",
            "updated": now.get("obsTime", ""),
            "now": {
                "temp": now.get("temp", "--"), "feelsLike": now.get("feelsLike", "--"),
                "text": now.get("text", ""), "icon": now.get("icon", ""),
                "humidity": now.get("humidity", "--"), "windDir": now.get("windDir", ""),
                "windScale": now.get("windScale", "--"), "pressure": now.get("pressure", "--"),
            },
            "daily": [
                {"date": d.get("fxDate", ""), "tempMax": d.get("tempMax", "--"),
                 "tempMin": d.get("tempMin", "--"), "textDay": d.get("textDay", ""),
                 "textNight": d.get("textNight", ""), "iconDay": d.get("iconDay", "")}
                for d in daily
            ],
        }


# 常用城市坐标表（Open-Meteo geocoding 对中文城市支持不佳，内置表保证准确）
CITY_COORDS = {
    "北京": (39.9042, 116.4074), "上海": (31.2304, 121.4737),
    "广州": (23.1291, 113.2644), "深圳": (22.5431, 114.0579),
    "长沙": (28.2282, 112.9388), "成都": (30.5728, 104.0668),
    "重庆": (29.5630, 106.5516), "武汉": (30.5928, 114.3055),
    "杭州": (30.2741, 120.1551), "南京": (32.0603, 118.7969),
    "西安": (34.3416, 108.9398), "郑州": (34.7466, 113.6254),
    "天津": (39.3434, 117.3616), "苏州": (31.2989, 120.5853),
    "青岛": (36.0671, 120.3826), "大连": (38.9140, 121.6147),
    "厦门": (24.4798, 118.0894), "福州": (26.0745, 119.2965),
    "济南": (36.6512, 117.1201), "合肥": (31.8206, 117.2272),
    "南昌": (28.6820, 115.8579), "昆明": (24.8801, 102.8329),
    "贵阳": (26.6470, 106.6302), "南宁": (22.8170, 108.3665),
    "海口": (20.0440, 110.1999), "三亚": (18.2528, 109.5119),
    "兰州": (36.0611, 103.8343), "西宁": (36.6171, 101.7782),
    "银川": (38.4872, 106.2309), "乌鲁木齐": (43.8256, 87.6168),
    "呼和浩特": (40.8424, 111.7490), "太原": (37.8706, 112.5489),
    "石家庄": (38.0428, 114.5149), "沈阳": (41.8057, 123.4315),
    "长春": (43.8171, 125.3235), "哈尔滨": (45.8038, 126.5349),
    "拉萨": (29.6520, 91.1721), "无锡": (31.4912, 120.3119),
    "宁波": (29.8683, 121.5440), "佛山": (23.0218, 113.1219),
    "东莞": (23.0207, 113.7518), "珠海": (22.2710, 113.5767),
    "温州": (27.9938, 120.6994), "徐州": (34.2044, 117.2857),
    "洛阳": (34.6181, 112.4540), "香港": (22.3193, 114.1694),
    "澳门": (22.1987, 113.5439), "台北": (25.0330, 121.5654),
}


async def _openmeteo(city: str) -> dict:
    """Open-Meteo 兜底（免费、无需 key），返回与和风同构的数据"""
    lat = lon = None
    display = city
    if city in CITY_COORDS:
        lat, lon = CITY_COORDS[city]

    async with httpx.AsyncClient(timeout=15) as client:
        if lat is None:
            geo = await client.get("https://geocoding-api.open-meteo.com/v1/search",
                                   params={"name": city, "count": 5, "language": "zh", "format": "json"})
            geo.raise_for_status()
            results = geo.json().get("results") or []
            if not results:
                raise HTTPException(status_code=404, detail=f"没找到城市「{city}」，换个名字试试？")
            # 取人口最多（最可能是主城区）的结果
            r = max(results, key=lambda x: x.get("population") or 0)
            lat, lon = r["latitude"], r["longitude"]
            name = r.get("name", city)
            adm1 = r.get("admin1", "") or ""
            display = f"{adm1}{name}" if adm1 else name

        w = await client.get("https://api.open-meteo.com/v1/forecast", params={
            "latitude": lat, "longitude": lon,
            "current": "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl",
            "daily": "weather_code,temperature_2m_max,temperature_2m_min",
            "timezone": "auto", "forecast_days": 7,
        })
        w.raise_for_status()
        j = w.json()
        cur = j["current"]
        daily = j["daily"]
        code = int(cur["weather_code"])

        return {
            "city": display, "query": city, "provider": "open-meteo",
            "updated": cur.get("time", ""),
            "now": {
                "temp": str(round(cur["temperature_2m"])),
                "feelsLike": str(round(cur["apparent_temperature"])),
                "text": WMO_TEXT.get(code, "未知"), "icon": WMO_ICON.get(code, "999"),
                "humidity": str(cur["relative_humidity_2m"]),
                "windDir": _deg_to_dir(cur["wind_direction_10m"]),
                "windScale": str(_wind_scale(cur["wind_speed_10m"])),
                "pressure": str(round(cur["pressure_msl"])),
            },
            "daily": [
                {"date": daily["time"][i], "tempMax": str(round(daily["temperature_2m_max"][i])),
                 "tempMin": str(round(daily["temperature_2m_min"][i])),
                 "textDay": WMO_TEXT.get(int(daily["weather_code"][i]), "未知"),
                 "textNight": WMO_TEXT.get(int(daily["weather_code"][i]), "未知"),
                 "iconDay": WMO_ICON.get(int(daily["weather_code"][i]), "999")}
                for i in range(len(daily["time"]))
            ],
        }


# ---------- 天气接口 ----------

def _qweather_icon(code: str) -> str:
    """和风天气天气代码 -> 中文字样 + emoji（前端也有映射，这里兜底）"""
    table = {
        "100": "晴 ☀️", "101": "多云 ⛅", "102": "少云 ☁️", "103": "晴间多云 ⛅",
        "104": "阴 ☁️", "150": "晴 🌙", "151": "多云 ⛅",
        "300": "阵雨 🌦️", "301": "强阵雨 ⛈️", "302": "雷阵雨 ⛈️",
        "303": "强雷阵雨 ⛈️", "304": "雷阵雨伴有冰雹 🌨️",
        "305": "小雨 🌧️", "306": "中雨 🌧️", "307": "大雨 🌧️",
        "308": "极端降雨 🌀", "309": "毛毛雨 🌦️", "310": "暴雨 🌊",
        "311": "大暴雨 🌊", "312": "特大暴雨 🌀", "313": "冻雨 ❄️",
        "314": "小到中雨 🌧️", "315": "中到大雨 🌧️", "316": "大到暴雨 🌊",
        "317": "暴雨到大暴雨 🌊", "318": "大暴雨到特大暴雨 🌀",
        "399": "雨 🌧️",
        "400": "小雪 🌨️", "401": "中雪 ❄️", "402": "大雪 ❄️",
        "403": "暴雪 ❄️", "404": "雨夹雪 🌨️", "405": "雨雪天气 🌨️",
        "406": "阵雨夹雪 🌨️", "407": "阵雪 🌨️", "408": "小到中雪 ❄️",
        "409": "中到大雪 ❄️", "410": "大到暴雪 ❄️", "499": "雪 ❄️",
        "500": "薄雾 🌫️", "501": "雾 🌫️", "502": "霾 😷", "503": "扬沙 🌪️",
        "504": "浮尘 🌪️", "507": "沙尘暴 🌪️", "508": "强沙尘暴 🌪️",
        "509": "浓雾 🌫️", "510": "强浓雾 🌫️", "511": "中度霾 😷",
        "512": "重度霾 😷", "513": "严重霾 😷", "514": "大雾 🌫️",
        "515": "特强浓雾 🌫️",
        "900": "热 🥵", "901": "冷 🥶", "999": "未知 🌡️",
    }
    return table.get(code, "🌡️")


@app.get("/api/weather")
async def weather(city: str = None):
    city = (city or DEFAULT_CITY).strip()

    # 10 分钟缓存
    if (_weather_cache["data"] and _weather_cache["city"] == city
            and time.time() - _weather_cache["ts"] < 600):
        return _weather_cache["data"]

    try:
        if QWEATHER_API_HOST and QWEATHER_API_KEY:
            result = await _qweather(city)
        else:
            result = await _openmeteo(city)
        _weather_cache.update({"ts": time.time(), "city": city, "data": result})
        return result
    except HTTPException:
        raise
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"天气服务连接失败：{e}")


# ---------- 用量接口 ----------

@app.get("/api/usage")
def get_usage():
    return load_usage()


@app.get("/api/balance")
async def get_balance():
    """查询 DeepSeek 账户余额（官方 /user/balance 接口，60 秒缓存）"""
    if not DEEPSEEK_API_KEY:
        raise HTTPException(status_code=500, detail="后端还没配置 DEEPSEEK_API_KEY")

    if _balance_cache["data"] and time.time() - _balance_cache["ts"] < 60:
        return _balance_cache["data"]

    try:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.get("https://api.deepseek.com/user/balance",
                                    headers={"Authorization": f"Bearer {DEEPSEEK_API_KEY}"})
            resp.raise_for_status()
            data = resp.json()
        infos = data.get("balance_infos") or []
        info = next((i for i in infos if i.get("currency") == "CNY"), None) or (infos[0] if infos else {})
        result = {
            "is_available": bool(data.get("is_available", False)),
            "currency": info.get("currency", "CNY"),
            "total_balance": float(info.get("total_balance") or 0),
            "granted_balance": float(info.get("granted_balance") or 0),
            "topped_up_balance": float(info.get("topped_up_balance") or 0),
        }
        _balance_cache.update({"ts": time.time(), "data": result})
        return result
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"余额查询失败：{e}")


@app.post("/api/usage/reset")
def reset_usage(req: ResetRequest):
    data = load_usage()
    if req.session_id in data["sessions"]:
        data["sessions"][req.session_id] = {"prompt": 0, "completion": 0, "cost": 0.0}
    save_usage(data)
    return {"ok": True}


# ---------- 首页订阅接口（Lumora 首页邮箱订阅） ----------

class EarlyAccessRequest(BaseModel):
    email: str


EARLY_ACCESS_FILE = BASE_DIR / "data" / "early-access.json"


@app.post("/api/early-access")
def early_access(req: EarlyAccessRequest):
    email = req.email.strip()
    if not email or "@" not in email or "." not in email:
        raise HTTPException(status_code=400, detail="邮箱格式好像不太对，再检查一下？")
    EARLY_ACCESS_FILE.parent.mkdir(parents=True, exist_ok=True)
    try:
        with open(EARLY_ACCESS_FILE, encoding="utf-8") as f:
            data = json.load(f)
    except Exception:
        data = {"emails": []}
    if email not in data["emails"]:
        data["emails"].append(email)
    with open(EARLY_ACCESS_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return {"ok": True, "email": email}


# ---------- 照片墙管理接口 ----------

class PhotoTitleUpdate(BaseModel):
    title: str = ""


class PhotoReorderRequest(BaseModel):
    ids: list[str]


class PhotoSettingsRequest(BaseModel):
    rounds: int = Field(ge=1, le=6)


@app.get("/api/photos")
def get_photos():
    with PHOTO_LOCK:
        return _new_photo_state(_load_photo_store())


@app.post("/api/photos", status_code=201, dependencies=[Depends(require_local)])
def add_photo(file: UploadFile = File(...), title: str = Form("")):
    stored_name, _ = _store_upload(file)
    try:
        with PHOTO_LOCK:
            data = _load_photo_store()
            if len(data["photos"]) >= MAX_PHOTOS:
                raise HTTPException(status_code=400, detail=f"最多支持 {MAX_PHOTOS} 张照片")
            data["photos"].append({
                "id": uuid.uuid4().hex,
                "file": stored_name,
                "title": _clean_title(title, Path(file.filename or "").stem),
                "created_at": time.time(),
            })
            _save_photo_store(data)
    except Exception:
        try:
            (PHOTO_DIR / stored_name).unlink()
        except OSError:
            pass
        raise
    return _new_photo_state(data)


@app.post("/api/photos/reorder", dependencies=[Depends(require_local)])
def reorder_photos(req: PhotoReorderRequest):
    with PHOTO_LOCK:
        data = _load_photo_store()
        current_ids = [str(p.get("id", "")) for p in data["photos"]]
        if len(req.ids) != len(current_ids) or set(req.ids) != set(current_ids):
            raise HTTPException(status_code=400, detail="排序列表与当前照片不一致")
        by_id = {str(p.get("id", "")): p for p in data["photos"]}
        data["photos"] = [by_id[photo_id] for photo_id in req.ids]
        _save_photo_store(data)
    return _new_photo_state(data)


@app.put("/api/photos/settings", dependencies=[Depends(require_local)])
def update_photo_settings(req: PhotoSettingsRequest):
    with PHOTO_LOCK:
        data = _load_photo_store()
        data["rounds"] = req.rounds
        _save_photo_store(data)
    return _new_photo_state(data)


@app.patch("/api/photos/{photo_id}", dependencies=[Depends(require_local)])
def update_photo_title(photo_id: str, req: PhotoTitleUpdate):
    with PHOTO_LOCK:
        data = _load_photo_store()
        photo = next((p for p in data["photos"] if p.get("id") == photo_id), None)
        if not photo:
            raise HTTPException(status_code=404, detail="照片不存在")
        photo["title"] = _clean_title(req.title)
        _save_photo_store(data)
    return _new_photo_state(data)


@app.delete("/api/photos/{photo_id}", dependencies=[Depends(require_local)])
def delete_photo(photo_id: str):
    with PHOTO_LOCK:
        data = _load_photo_store()
        photo = next((p for p in data["photos"] if p.get("id") == photo_id), None)
        if not photo:
            raise HTTPException(status_code=404, detail="照片不存在")
        data["photos"] = [p for p in data["photos"] if p.get("id") != photo_id]
        _save_photo_store(data)

    file_name = Path(str(photo.get("file", ""))).name
    if file_name:
        try:
            (PHOTO_DIR / file_name).unlink(missing_ok=True)
        except OSError:
            pass
    return _new_photo_state(data)


@app.put("/api/photos/{photo_id}/image", dependencies=[Depends(require_local)])
def replace_photo_image(photo_id: str, file: UploadFile = File(...)):
    stored_name, _ = _store_upload(file)
    old_name = ""
    try:
        with PHOTO_LOCK:
            data = _load_photo_store()
            photo = next((p for p in data["photos"] if p.get("id") == photo_id), None)
            if not photo:
                raise HTTPException(status_code=404, detail="照片不存在")
            old_name = str(photo.get("file", ""))
            photo["file"] = stored_name
            _save_photo_store(data)
    except Exception:
        try:
            (PHOTO_DIR / stored_name).unlink()
        except OSError:
            pass
        raise

    old_file = Path(old_name).name
    if old_file and old_file != stored_name:
        try:
            (PHOTO_DIR / old_file).unlink(missing_ok=True)
        except OSError:
            pass
    return _new_photo_state(data)


# ---------- AI Lab（本地 ManimGX） ----------

@app.get("/api/lab/status")
def lab_status():
    return {
        "available": LAB_PYTHON.is_file(),
        "engine": "manimgx",
        "timeout": LAB_TIMEOUT,
    }


@app.post("/api/lab/render", dependencies=[Depends(require_local)])
def lab_render(payload: LabRenderRequest):
    if not LAB_PYTHON.is_file():
        raise HTTPException(
            status_code=503,
            detail="本地 ManimGX 环境未安装，请先创建 lab-manimgx/.venv",
        )
    if not LAB_LOCK.acquire(blocking=False):
        raise HTTPException(status_code=429, detail="已有渲染任务在运行，请稍后再试")
    workdir = Path(tempfile.mkdtemp(prefix="lumora-lab-"))
    try:
        scene = workdir / "scene.py"
        scene.write_text(payload.code, encoding="utf-8")
        # 不把模型 API Key 传给用户可编辑的渲染进程
        env = {
            key: value
            for key, value in os.environ.items()
            if not key.startswith(("DEEPSEEK_", "OPENROUTER_", "QWEATHER_"))
        }
        env["PYTHONIOENCODING"] = "utf-8"
        env["PYTHONUTF8"] = "1"
        flags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
        try:
            proc = subprocess.run(
                [str(LAB_PYTHON), "-m", "manimgx", "render", str(scene)],
                cwd=str(workdir),
                env=env,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=LAB_TIMEOUT,
                creationflags=flags,
            )
        except subprocess.TimeoutExpired:
            raise HTTPException(
                status_code=504,
                detail=f"渲染超过 {LAB_TIMEOUT} 秒，请精简场景后重试",
            )
        outputs = sorted(workdir.glob("*.mp4"), key=lambda path: path.stat().st_mtime)
        if proc.returncode != 0 or not outputs:
            message = (proc.stderr or proc.stdout or "渲染失败").strip()
            message = LAB_ANSI.sub("", message)[-1800:]
            raise HTTPException(status_code=422, detail=message or "渲染失败")
        video = outputs[-1]
        if video.stat().st_size > LAB_MAX_OUTPUT:
            raise HTTPException(status_code=413, detail="输出视频过大，请缩短场景")
        return Response(
            content=video.read_bytes(),
            media_type="video/mp4",
            headers={"Cache-Control": "no-store"},
        )
    finally:
        LAB_LOCK.release()
        shutil.rmtree(workdir, ignore_errors=True)


# ---------- 静态页面 ----------

# 首页：Lumora（Vite 构建产物）全屏影视首页
LUMORA_DIST = BASE_DIR.parent / "dist"

# 照片墙：首次启动生成种子图与清单，然后挂载上传目录
_init_photo_store()
app.mount("/uploads/photos", StaticFiles(directory=PHOTO_DIR), name="photos")


@app.get("/")
def index():
    return FileResponse(LUMORA_DIST / "index.html")


# 作品集页面（独立 HTML，不用目录挂载，避免 404）
@app.get("/portfolio")
def portfolio_index():
    return FileResponse(BASE_DIR / "static" / "portfolio" / "index.html")


@app.get("/portfolio/projects")
def portfolio_projects():
    return FileResponse(BASE_DIR / "static" / "portfolio" / "projects.html")


@app.get("/portfolio/chat")
def portfolio_chat():
    return FileResponse(BASE_DIR / "static" / "portfolio" / "chat.html")


# 工作台页面
@app.get("/workbench")
def workbench_index():
    return FileResponse(BASE_DIR / "static" / "workbench" / "index.html")


@app.get("/workbench/app")
def workbench_app():
    return FileResponse(BASE_DIR / "static" / "workbench" / "workbench.html")


# 首页（Lumora）构建产物资源：/assets、/lab、/favicon.svg
app.mount("/assets", StaticFiles(directory=LUMORA_DIST / "assets"), name="home-assets")
app.mount(
    "/lab",
    StaticFiles(directory=LUMORA_DIST / "lab", check_dir=False),
    name="lab-assets",
)


@app.get("/favicon.ico")
def favicon_ico():
    return FileResponse(LUMORA_DIST / "favicon.ico")


@app.get("/favicon-16.png")
def favicon_16():
    return FileResponse(LUMORA_DIST / "favicon-16.png")


@app.get("/favicon-32.png")
def favicon_32():
    return FileResponse(LUMORA_DIST / "favicon-32.png")


@app.get("/favicon-48.png")
def favicon_48():
    return FileResponse(LUMORA_DIST / "favicon-48.png")


@app.get("/icon-192.png")
def icon_192():
    return FileResponse(LUMORA_DIST / "icon-192.png")


@app.get("/icon-512.png")
def icon_512():
    return FileResponse(LUMORA_DIST / "icon-512.png")


@app.get("/apple-touch-icon.png")
def apple_touch_icon():
    return FileResponse(LUMORA_DIST / "apple-touch-icon.png")


# 通用静态资源（css / js / 图片等）
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")


# ---------- 启动入口 ----------

if __name__ == "__main__":
    import os
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
